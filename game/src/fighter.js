// One fighter: position, health, and the state machine that drives how they
// move, attack, block, take hits and fall. Hit resolution lives in world.js;
// this file only owns what a fighter is and what they are doing.

import {
  ATTACKS, BODY, FIGHTERS, GRAVITY, JUMP_VELOCITY, STEP, WALK_SPEED,
} from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_ATTACK = 'attack';
export const STATE_BLOCK = 'block';
export const STATE_HIT = 'hit';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

export function createFighter(defId, x, facing) {
  const def = FIGHTERS[defId];
  return {
    def,
    x,
    y: 0, // height above the ground line; 0 means feet on the ground
    vx: 0,
    vy: 0,
    facing,
    hp: 100,
    state: STATE_IDLE,
    stateT: 0,
    attackKind: null,
    attackT: 0,
    attackHasHit: false,
    roundsWon: 0,
    walkPhase: 0,
  };
}

/** The merged attack numbers for this fighter and kind (per-fighter overrides apply). */
export function attackData(fighter, kind) {
  const base = ATTACKS[kind];
  const tweak = fighter.def[kind] ?? {};
  return { ...base, ...tweak };
}

/** Total length of a swing, in seconds. */
export function attackDuration(fighter, kind) {
  const data = attackData(fighter, kind);
  return (data.startup + data.active + data.recovery) * STEP;
}

/** Which part of the swing the fighter is in: 'startup' | 'active' | 'recovery'. */
export function attackPhase(fighter) {
  if (fighter.state !== STATE_ATTACK || !fighter.attackKind) return null;
  const data = attackData(fighter, fighter.attackKind);
  const frame = Math.floor(fighter.attackT / STEP);
  if (frame < data.startup) return 'startup';
  if (frame < data.startup + data.active) return 'active';
  return 'recovery';
}

/** True while the swing's hitbox is out. */
export function attackIsActive(fighter) {
  return attackPhase(fighter) === 'active';
}

/** The x of the swing's leading edge, in world coordinates. */
export function attackReach(fighter) {
  const data = attackData(fighter, fighter.attackKind);
  return fighter.x + fighter.facing * data.range;
}

function startAttack(fighter, kind) {
  fighter.state = STATE_ATTACK;
  fighter.stateT = 0;
  fighter.attackKind = kind;
  fighter.attackT = 0;
  fighter.attackHasHit = false;
  fighter.vx = 0;
}

function enterHit(fighter, hitstun) {
  fighter.state = STATE_HIT;
  fighter.stateT = 0;
  fighter.attackKind = null;
  fighter.hitstun = hitstun;
}

/**
 * Drive one fighter for a step from their intent: { move: -1|0|1,
 * blocking: boolean, light: boolean, heavy: boolean }. Jump is handled by the
 * world (it owns gravity); this file owns the ground state machine.
 */
export function applyIntent(fighter, intent, dt) {
  fighter.stateT += dt;
  if (fighter.state === STATE_KO || fighter.state === STATE_WIN) return;

  if (fighter.state === STATE_HIT) {
    if (fighter.stateT >= (fighter.hitstun ?? 0.3)) {
      fighter.state = STATE_IDLE;
      fighter.stateT = 0;
    }
    return;
  }

  if (fighter.state === STATE_ATTACK) {
    fighter.attackT += dt;
    if (fighter.attackT >= attackDuration(fighter, fighter.attackKind)) {
      fighter.state = STATE_IDLE;
      fighter.stateT = 0;
      fighter.attackKind = null;
    }
    return;
  }

  const onGround = fighter.y === 0;
  const speed = fighter.def.walkSpeed ?? WALK_SPEED;

  // A blocked hit holds the fighter in block for its blockstun.
  if (fighter.state === STATE_BLOCK && (fighter.blockstun ?? 0) > 0) {
    fighter.blockstun -= dt;
    fighter.vx = 0;
    return;
  }
  fighter.blockstun = 0;

  if (intent.blocking && onGround) {
    fighter.state = STATE_BLOCK;
    fighter.vx = 0;
    return;
  }
  if (fighter.state === STATE_BLOCK && !intent.blocking) {
    fighter.state = STATE_IDLE;
    fighter.stateT = 0;
  }

  if (intent.light && onGround && fighter.state !== STATE_BLOCK) {
    startAttack(fighter, 'light');
    return;
  }
  if (intent.heavy && onGround && fighter.state !== STATE_BLOCK) {
    startAttack(fighter, 'heavy');
    return;
  }

  if (!onGround) {
    fighter.state = STATE_JUMP;
    fighter.vx = intent.move * speed;
    return;
  }

  if (intent.move !== 0) {
    fighter.state = STATE_WALK;
    fighter.vx = intent.move * speed;
    fighter.walkPhase += dt * 11;
  } else {
    fighter.state = STATE_IDLE;
    fighter.vx = 0;
  }
}

/** Apply gravity and integrate position. Called by the world after intents. */
export function integrate(fighter, dt, groundY) {
  void groundY;
  if (fighter.y > 0 || fighter.vy !== 0) {
    fighter.vy += GRAVITY * dt;
    fighter.y += fighter.vy * dt;
    if (fighter.y >= 0) {
      fighter.y = 0;
      fighter.vy = 0;
      if (fighter.state === STATE_JUMP) {
        fighter.state = STATE_IDLE;
        fighter.stateT = 0;
      }
    }
  }
  fighter.x += fighter.vx * dt;
}

/** Start a jump from the ground. Returns false when it cannot jump. */
export function tryJump(fighter) {
  if (fighter.y !== 0) return false;
  if (fighter.state === STATE_ATTACK || fighter.state === STATE_HIT) return false;
  if (fighter.state === STATE_KO || fighter.state === STATE_WIN) return false;
  fighter.vy = JUMP_VELOCITY;
  fighter.y = -1; // leave the ground line so gravity takes over
  fighter.state = STATE_JUMP;
  fighter.stateT = 0;
  return true;
}

/** Deal damage from a hit that got through. Returns the damage actually dealt. */
export function takeHit(fighter, data, fromX) {
  const damage = data.damage;
  fighter.hp = Math.max(0, fighter.hp - damage);
  const dir = fighter.x >= fromX ? 1 : -1;
  fighter.vx = dir * data.knockback;
  if (fighter.y === 0) fighter.vx = dir * data.knockback;
  enterHit(fighter, data.hitstun);
  return damage;
}

/** A blocked hit: chip damage, a short blockstun, a small shove, no hitstun. */
export function takeBlockedHit(fighter, data, fromX) {
  fighter.hp = Math.max(0, fighter.hp - data.chip);
  const dir = fighter.x >= fromX ? 1 : -1;
  fighter.vx = dir * data.knockback * 0.25;
  fighter.state = STATE_BLOCK;
  fighter.stateT = 0;
  fighter.blockstun = data.blockstun;
  return data.chip;
}

/** Drop the fighter to the ground, beaten. */
export function knockOut(fighter) {
  fighter.state = STATE_KO;
  fighter.stateT = 0;
  fighter.attackKind = null;
  fighter.vx = 0;
  fighter.vy = 0;
}

/** The winner's pose after the round. */
export function celebrate(fighter) {
  fighter.state = STATE_WIN;
  fighter.stateT = 0;
  fighter.attackKind = null;
  fighter.vx = 0;
}

/** Put a fighter back at their mark for a new round. */
export function resetForRound(fighter, x, facing) {
  fighter.x = x;
  fighter.y = 0;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.facing = facing;
  fighter.hp = 100;
  fighter.state = STATE_IDLE;
  fighter.stateT = 0;
  fighter.attackKind = null;
  fighter.attackT = 0;
  fighter.attackHasHit = false;
  fighter.walkPhase = 0;
}

/** Body helpers the world and renderer share. */
export function bodyHalfWidth() {
  return BODY.halfWidth;
}

export function bodyHeight() {
  return BODY.height;
}
