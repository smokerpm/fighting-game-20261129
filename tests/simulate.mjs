// Headless checks for the fight itself: the world and fighters import
// nothing from the DOM, so the rules can be exercised in plain Node.
// Run: node tests/simulate.mjs
import assert from 'node:assert';
import { STEP } from '../game/src/config.js';
import {
  EVENT_HIT, EVENT_KO, PHASE_FIGHT, createWorld, startRound, stepWorld,
} from '../game/src/world.js';

const IDLE = { move: 0, blocking: false, light: false, heavy: false, jump: false };

function fightSteps(world, intentsFor, steps) {
  let events = 0;
  for (let i = 0; i < steps; i += 1) {
    events = stepWorld(world, intentsFor(i), STEP);
    if (events & EVENT_KO) break;
  }
  return events;
}

/** Both fighters walk at each other and swing whenever they are close. */
function brawler(world, aggression) {
  return (i) => {
    void i;
    return world.fighters.map((me, index) => {
      const foe = world.fighters[1 - index];
      const gap = Math.abs(foe.x - me.x);
      const toward = foe.x > me.x ? 1 : -1;
      const inRange = gap <= 150;
      return {
        move: inRange ? 0 : toward,
        blocking: false,
        light: inRange && (index + Math.floor(i / 7)) % 2 === 0,
        heavy: inRange && (index + Math.floor(i / 7)) % 2 === 1 && i % 23 === 0,
        jump: false,
      };
    });
  };
}

// 1. A scripted match finishes: someone takes two rounds.
{
  const world = createWorld();
  world.phase = PHASE_FIGHT;
  world.phaseT = 0;
  let steps = 0;
  while (world.phase !== 'matchEnd' && steps < 60 * 60 * 6) {
    fightSteps(world, brawler(world, 0.5), 1);
    steps += 1;
    if (world.phase === 'roundEnd') {
      // Let the round-end timer run out so the next round starts.
      for (let i = 0; i < 60 * 3; i += 1) stepWorld(world, [IDLE, IDLE], STEP);
    }
  }
  assert.equal(world.phase, 'matchEnd', `match should end, phase is ${world.phase}`);
  assert.ok(world.matchWinner === 0 || world.matchWinner === 1, 'a winner is named');
  assert.equal(world.fighters[world.matchWinner].roundsWon, 2, 'winner took two rounds');
  console.log(`1. match completes: ${world.fighters[world.matchWinner].def.name} wins in ${steps} steps — ok`);
}

// 2. A light jab that lands deals its full damage; a blocked one only chips.
function jabDamage(blocking) {
  const world = createWorld();
  world.phase = PHASE_FIGHT;
  world.phaseT = 0;
  const [a, b] = world.fighters;
  a.x = 500;
  b.x = 560; // inside light range, facing each other
  a.facing = 1;
  b.facing = -1;
  const before = b.hp;
  let landed = false;
  for (let i = 0; i < 60 && !landed; i += 1) {
    const events = stepWorld(world, [
      { ...IDLE, light: i === 0 },
      { ...IDLE, blocking },
    ], STEP);
    if (events & EVENT_HIT) landed = true;
    if (b.hp < before) landed = true;
  }
  assert.ok(landed, 'the jab should land');
  return before - b.hp;
}
{
  const open = jabDamage(false);
  const blocked = jabDamage(true);
  assert.equal(open, 6, `open jab deals 6, dealt ${open}`);
  assert.equal(blocked, 1, `blocked jab chips 1, dealt ${blocked}`);
  console.log(`2. jab damage open=${open} blocked=${blocked} — ok`);
}

// 3. A heavy swing deals 14 and knocks the defender back.
{
  const world = createWorld();
  world.phase = PHASE_FIGHT;
  world.phaseT = 0;
  const [a, b] = world.fighters;
  a.x = 500;
  b.x = 580;
  a.facing = 1;
  b.facing = -1;
  const beforeX = b.x;
  const beforeHp = b.hp;
  let landed = false;
  for (let i = 0; i < 90 && !landed; i += 1) {
    stepWorld(world, [{ ...IDLE, heavy: i === 0 }, IDLE], STEP);
    if (b.hp < beforeHp) landed = true;
  }
  assert.ok(landed, 'the heavy swing should land');
  assert.equal(beforeHp - b.hp, 14, `heavy deals 14, dealt ${beforeHp - b.hp}`);
  // Let the knockback slide play out before measuring the distance.
  for (let i = 0; i < 20; i += 1) stepWorld(world, [IDLE, IDLE], STEP);
  assert.ok(b.x > beforeX + 20, `heavy knocks back, moved ${b.x - beforeX}px`);
  console.log(`3. heavy damage=14 knockback=${Math.round(b.x - beforeX)}px — ok`);
}

// 4. A jump leaves the ground and comes back down.
{
  const world = createWorld();
  world.phase = PHASE_FIGHT;
  world.phaseT = 0;
  const [a] = world.fighters;
  let highest = 0;
  let jumped = false;
  for (let i = 0; i < 120; i += 1) {
    stepWorld(world, [{ ...IDLE, jump: i === 0 }, IDLE], STEP);
    if (a.y < 0) jumped = true;
    highest = Math.min(highest, a.y);
    if (jumped && a.y === 0) break;
  }
  assert.ok(jumped, 'the fighter should leave the ground');
  assert.ok(highest < -100, `jump should clear 100px, cleared ${-highest}px`);
  assert.equal(a.y, 0, 'the fighter should land back on the ground');
  console.log(`4. jump peak=${Math.round(-highest)}px, lands — ok`);
}

// 5. The round timer counts down, and a fresh round resets health.
{
  const world = createWorld();
  world.phase = PHASE_FIGHT;
  world.phaseT = 0;
  for (let i = 0; i < 60; i += 1) stepWorld(world, [IDLE, IDLE], STEP);
  assert.ok(world.timer < 60 && world.timer > 58, `timer runs, now ${world.timer.toFixed(2)}`);
  world.fighters[0].hp = 40;
  startRound(world);
  assert.equal(world.fighters[0].hp, 100, 'a new round restores health');
  assert.equal(world.timer, 60, 'a new round restores the timer');
  console.log(`5. timer=${world.timer.toFixed(1)}s after reset, health restored — ok`);
}

// 6. The same scripted fight, twice, ends byte-identical: the sim is deterministic.
function runScripted() {
  const world = createWorld();
  world.phase = PHASE_FIGHT;
  world.phaseT = 0;
  for (let i = 0; i < 60 * 25; i += 1) {
    fightSteps(world, brawler(world, 0.5), 1);
    if (world.phase === 'roundEnd') {
      for (let j = 0; j < 60 * 3; j += 1) stepWorld(world, [IDLE, IDLE], STEP);
    }
    if (world.phase === 'matchEnd') break;
  }
  return JSON.stringify({
    phase: world.phase,
    round: world.round,
    winner: world.matchWinner,
    hp: world.fighters.map((f) => f.hp),
    x: world.fighters.map((f) => Math.round(f.x * 1000) / 1000),
    wins: world.fighters.map((f) => f.roundsWon),
  });
}
{
  const first = runScripted();
  const second = runScripted();
  assert.equal(first, second, 'two runs of the same script must match');
  console.log(`6. determinism: identical final state — ok (${first})`);
}

console.log('all simulation checks passed');
