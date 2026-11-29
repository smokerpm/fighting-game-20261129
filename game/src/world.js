// The match: two fighters, a round timer, best-of-three rounds, and the hit
// resolution between them. The world steps in fixed 1/60 s steps and reports
// events (hit, block, KO, round end) so the main loop can play sounds and
// shake the screen.

import {
  BODY, FIELD, MAX_HP, ROUND_SECONDS, START_GAP, STEP, WINS_TO_TAKE_MATCH,
} from './config.js';
import {
  STATE_ATTACK, STATE_BLOCK, STATE_HIT, STATE_KO, STATE_WIN,
  applyIntent, attackData, attackIsActive, attackReach, celebrate, createFighter,
  integrate, knockOut, resetForRound, takeBlockedHit, takeHit, tryJump,
} from './fighter.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND_END = 8;
export const EVENT_MATCH_END = 16;
export const EVENT_JUMP = 32;

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const INTRO_SECONDS = 1.1;
const ROUND_END_SECONDS = 2.4;
const MATCH_END_SECONDS = 3.2;
const WALL_LEFT = 96;
const WALL_RIGHT = FIELD.width - 96;
const PUSH_OUT = BODY.halfWidth * 2 + 34;

export function createWorld() {
  const world = {
    fighters: [
      createFighter('raka', FIELD.width / 2 - START_GAP / 2, 1),
      createFighter('nara', FIELD.width / 2 + START_GAP / 2, -1),
    ],
    phase: PHASE_INTRO,
    phaseT: 0,
    round: 1,
    timer: ROUND_SECONDS,
    hitstop: 0,
    slowmo: 0,
    timeScale: 1,
    shake: 0,
    winner: -1,
    matchWinner: -1,
    roundWinner: -1,
    sparks: [],
    dust: [],
    embers: [],
  };
  seedEmbers(world);
  return world;
}

function seedEmbers(world) {
  // Deterministic ambient embers, placed by a fixed pattern, not by chance.
  for (let i = 0; i < 26; i += 1) {
    const t = (i * 0.6180339887) % 1;
    world.embers.push({
      x: 40 + t * (FIELD.width - 80),
      y: 120 + ((i * 0.7548776662) % 1) * 380,
      speed: 14 + (i % 5) * 6,
      drift: (i % 2 === 0 ? 1 : -1) * (6 + (i % 3) * 4),
      size: 1.5 + (i % 3),
      phase: (i * 0.37) % (Math.PI * 2),
    });
  }
}

export function startMatch(world) {
  world.round = 1;
  world.fighters[0].roundsWon = 0;
  world.fighters[1].roundsWon = 0;
  world.matchWinner = -1;
  startRound(world);
}

export function startRound(world) {
  resetForRound(world.fighters[0], FIELD.width / 2 - START_GAP / 2, 1);
  resetForRound(world.fighters[1], FIELD.width / 2 + START_GAP / 2, -1);
  world.phase = PHASE_INTRO;
  world.phaseT = 0;
  world.timer = ROUND_SECONDS;
  world.hitstop = 0;
  world.slowmo = 0;
  world.timeScale = 1;
  world.shake = 0;
  world.winner = -1;
  world.roundWinner = -1;
  world.sparks = [];
  world.dust = [];
}

function endRound(world, winnerIndex) {
  world.phase = PHASE_ROUND_END;
  world.phaseT = 0;
  world.roundWinner = winnerIndex;
  world.winner = winnerIndex;
  const loser = world.fighters[1 - winnerIndex];
  const winner = world.fighters[winnerIndex];
  if (loser.hp <= 0) knockOut(loser);
  celebrate(winner);
  winner.roundsWon += 1;
  world.slowmo = 0.9;
  if (winner.roundsWon >= WINS_TO_TAKE_MATCH) {
    world.matchWinner = winnerIndex;
  }
}

function endMatch(world) {
  world.phase = PHASE_MATCH_END;
  world.phaseT = 0;
}

function spawnSpark(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + world.phaseT;
    const spread = speed * (0.5 + ((i * 7) % 5) / 8);
    world.sparks.push({
      x, y,
      vx: Math.cos(angle) * spread,
      vy: Math.sin(angle) * spread - 60,
      life: 0.32 + ((i * 3) % 4) * 0.05,
      t: 0,
      size: 3 + ((i * 5) % 3) * 1.5,
      color,
    });
  }
}

function spawnDust(world, x, y, count) {
  for (let i = 0; i < count; i += 1) {
    world.dust.push({
      x: x + (i - count / 2) * 9,
      y,
      vx: (i - count / 2) * 22,
      vy: -30 - (i % 3) * 14,
      life: 0.5,
      t: 0,
      size: 3 + (i % 3) * 2,
    });
  }
}

function updateParticles(world, dt) {
  for (const spark of world.sparks) {
    spark.t += dt;
    spark.x += spark.vx * dt;
    spark.y += spark.vy * dt;
    spark.vy += 500 * dt;
  }
  world.sparks = world.sparks.filter((s) => s.t < s.life);
  for (const puff of world.dust) {
    puff.t += dt;
    puff.x += puff.vx * dt;
    puff.y += puff.vy * dt;
  }
  world.dust = world.dust.filter((d) => d.t < d.life);
  for (const ember of world.embers) {
    ember.y -= ember.speed * dt;
    ember.x += Math.sin(world.phaseT * 0.7 + ember.phase) * ember.drift * dt;
    if (ember.y < 90) {
      ember.y = 500;
      ember.x = 40 + ((ember.x * 1.37 + 211) % (FIELD.width - 80));
    }
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 26);
}

/**
 * Step the world once. `intents` is [{move, blocking, light, heavy, jump}]
 * per fighter. Returns an event bitmask for the frame.
 */
export function stepWorld(world, intents, dt) {
  let events = EVENT_NONE;
  world.phaseT += dt;

  if (world.phase === PHASE_INTRO) {
    if (world.phaseT >= INTRO_SECONDS) {
      world.phase = PHASE_FIGHT;
      world.phaseT = 0;
    }
    updateParticles(world, dt);
    return events;
  }

  if (world.phase === PHASE_ROUND_END) {
    if (world.slowmo > 0) {
      world.slowmo -= dt;
      world.timeScale = 0.3;
    } else {
      world.timeScale = 1;
    }
    updateParticles(world, dt);
    for (const fighter of world.fighters) integrate(fighter, dt * world.timeScale, FIELD.groundY);
    if (world.phaseT >= ROUND_END_SECONDS) {
      if (world.matchWinner >= 0) endMatch(world);
      else {
        world.round += 1;
        startRound(world);
      }
    }
    return events;
  }

  if (world.phase === PHASE_MATCH_END) {
    updateParticles(world, dt);
    return events;
  }

  // PHASE_FIGHT
  if (world.hitstop > 0) {
    world.hitstop -= dt;
    updateParticles(world, dt * 0.2);
    return events;
  }

  world.timer -= dt;
  const [a, b] = world.fighters;

  for (let i = 0; i < 2; i += 1) {
    const fighter = world.fighters[i];
    const intent = intents[i];
    if (intent.jump) {
      if (tryJump(fighter)) events |= EVENT_JUMP;
    }
  }

  // Movement and attacks, via the fighter state machines.
  for (let i = 0; i < 2; i += 1) {
    const fighter = world.fighters[i];
    const intent = intents[i];
    applyIntent(fighter, {
      move: intent.move,
      blocking: intent.blocking,
      light: intent.light,
      heavy: intent.heavy,
    }, dt);
  }

  for (const fighter of world.fighters) integrate(fighter, dt, FIELD.groundY);

  // Walls and each other: bodies never overlap and never leave the arena.
  for (const fighter of world.fighters) {
    if (fighter.x < WALL_LEFT) fighter.x = WALL_LEFT;
    if (fighter.x > WALL_RIGHT) fighter.x = WALL_RIGHT;
  }
  const gap = b.x - a.x;
  if (gap < PUSH_OUT) {
    const push = (PUSH_OUT - gap) / 2;
    a.x = Math.max(WALL_LEFT, a.x - push);
    b.x = Math.min(WALL_RIGHT, b.x + push);
  }

  // Face each other on the ground.
  if (a.y === 0 && b.y === 0 && a.state !== STATE_KO && b.state !== STATE_KO) {
    a.facing = a.x < b.x ? 1 : -1;
    b.facing = b.x < a.x ? 1 : -1;
  }

  // Hit resolution: an active swing that reaches the other fighter.
  for (let i = 0; i < 2; i += 1) {
    const attacker = world.fighters[i];
    const defender = world.fighters[1 - i];
    if (attacker.state !== STATE_ATTACK || !attackIsActive(attacker) || attacker.attackHasHit) continue;
    const data = attackData(attacker, attacker.attackKind);
    const reach = attackReach(attacker);
    // The defender's near edge, on the side the attacker is swinging from.
    const defenderEdge = defender.x - attacker.facing * BODY.halfWidth;
    const inRange = attacker.facing === 1
      ? reach >= defenderEdge && attacker.x < defender.x + BODY.halfWidth
      : reach <= defenderEdge && attacker.x > defender.x - BODY.halfWidth;
    if (!inRange) continue;
    if (Math.abs(attacker.y - defender.y) > 90) continue;
    attacker.attackHasHit = true;
    const hitY = FIELD.groundY - 96;
    const hitX = defender.x - defender.facing * 30;
    const blocking = defender.state === STATE_BLOCK
      && defender.y === 0
      && defender.facing === -attacker.facing;
    if (blocking) {
      takeBlockedHit(defender, data, attacker.x);
      spawnSpark(world, hitX, hitY, '#9be8ff', 8, 220);
      world.hitstop = data.hitstop * 0.5;
      world.shake = Math.max(world.shake, 2);
      events |= EVENT_BLOCK;
    } else {
      takeHit(defender, data, attacker.x);
      spawnSpark(world, hitX, hitY, '#ffe9a3', 16, 340);
      spawnSpark(world, hitX, hitY, '#ff7a2f', 8, 220);
      world.hitstop = data.hitstop;
      world.shake = Math.max(world.shake, data.shake);
      events |= EVENT_HIT;
    }
    if (defender.hp <= 0) {
      events |= EVENT_KO;
      endRound(world, i);
      return events;
    }
  }

  // Dust when a fighter lands or starts walking.
  for (const fighter of world.fighters) {
    if (fighter.state === 'walk' && Math.floor(fighter.walkPhase * 2) !== Math.floor((fighter.walkPhase - dt * 11) * 2)) {
      spawnDust(world, fighter.x, FIELD.groundY, 1);
    }
  }

  updateParticles(world, dt);

  if (world.timer <= 0) {
    world.timer = 0;
    const winner = a.hp === b.hp ? -1 : (a.hp > b.hp ? 0 : 1);
    if (winner === -1) {
      // A drawn round is replayed: nobody scores, the round starts over.
      startRound(world);
    } else {
      endRound(world, winner);
      events |= EVENT_ROUND_END;
    }
    return events;
  }

  return events;
}
