// The screenshot scenes behind ?shot=start|play|clash|end. Each one plays the
// real rules forward from a fresh match for a fixed script, steered by a
// simple autopilot, so every frame is what a short game really looks like and
// the same seed always gives the same frame.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { EVENT_BLOCK, EVENT_HIT, EVENT_KO, PHASE_FIGHT, stepWorld } from './world.js';

const PLAY_WAIT_SECONDS = 4;
const CLASH_WAIT_SECONDS = 3;

/** A scripted pilot: walk into range, strike, sometimes guard, rarely hop. */
function makePilot(random, aggression) {
  let plan = { until: 0, move: 0, blocking: false, jump: false };
  return function pilot(world, index, step) {
    const me = world.fighters[index];
    const foe = world.fighters[1 - index];
    if (step < plan.until) {
      return { move: plan.move, blocking: plan.blocking, light: false, heavy: false, jump: plan.jump };
    }
    const gap = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 1 : -1;
    const foeAttacking = foe.state === 'attack';
    plan = { until: step + 10 + Math.floor(random() * 8), move: 0, blocking: false, jump: false };
    if (foeAttacking && random() < 0.35) {
      plan.blocking = true;
      plan.until = step + 14;
    } else if (gap > 150) {
      plan.move = toward;
      if (random() < 0.06) plan.jump = true;
    } else if (gap > 105) {
      plan.move = toward;
    }
    const light = gap <= 150 && random() < aggression;
    const heavy = gap <= 170 && random() < aggression * 0.4;
    return { move: plan.move, blocking: plan.blocking, light, heavy, jump: plan.jump };
  };
}

function idleIntent() {
  return { move: 0, blocking: false, light: false, heavy: false, jump: false };
}

function stepFight(world, pilots, steps) {
  let events = 0;
  for (let i = 0; i < steps; i += 1) {
    const intents = [pilots[0](world, 0, i), pilots[1](world, 1, i)];
    events = stepWorld(world, intents, STEP);
    if (events & EVENT_KO) break;
  }
  return events;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Scenes: start (the round intro), play (mid-exchange, a hit landing),
 * clash (a heavy swing connecting), end (the KO and the winner's pose).
 */
export function stageShot(name, world, seed) {
  const random = createRandom(seed);
  const pilots = [makePilot(random, 0.5), makePilot(random, 0.5)];

  if (name !== 'play' && name !== 'clash' && name !== 'end') {
    world.phase = 'intro';
    world.phaseT = 0;
    return { screen: 'intro' };
  }

  // Skip the intro, then fight under the pilots until the scene's moment.
  let step = 0;
  const maxSteps = 60 * 40;
  if (name === 'end') {
    // The second fighter stands still, so the first one finishes the round.
    pilots[1] = () => idleIntent();
    pilots[0] = makePilot(random, 0.9);
  }
  while (step < maxSteps) {
    const intents = [pilots[0](world, 0, step), pilots[1](world, 1, step)];
    const events = stepWorld(world, intents, STEP);
    step += 1;
    // The KO lands in the same step the phase leaves FIGHT, so check the
    // scene's moment before the phase guard below can break out of the loop.
    if (name === 'end' && (events & EVENT_KO)) {
      for (let i = 0; i < 30; i += 1) stepWorld(world, [idleIntent(), idleIntent()], STEP);
      return { screen: 'ko' };
    }
    if (world.phase !== PHASE_FIGHT && step > 70) break;
    if (world.phase !== PHASE_FIGHT) continue;
    if (name === 'play' && (events & EVENT_HIT) && world.phaseT > PLAY_WAIT_SECONDS) {
      for (let i = 0; i < 2; i += 1) stepWorld(world, [idleIntent(), idleIntent()], STEP);
      return { screen: 'play' };
    }
    if (name === 'clash' && (events & (EVENT_HIT | EVENT_BLOCK)) && world.phaseT > CLASH_WAIT_SECONDS) {
      const attacker = world.fighters.find((f) => f.state === 'attack');
      if (attacker && attacker.attackKind === 'heavy') {
        for (let i = 0; i < 2; i += 1) stepWorld(world, [idleIntent(), idleIntent()], STEP);
        return { screen: 'play' };
      }
    }
  }
  // Fallback: whatever the fight reached, show it as a mid-fight frame.
  return { screen: 'play' };
}
