// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The match moves between intro, fight, round
// end and match end.
//
// ?seed=N fixes the autopilot. ?shot=start|play|clash|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import {
  EVENT_BLOCK, EVENT_HIT, EVENT_JUMP, EVENT_KO, PHASE_FIGHT, PHASE_INTRO,
  PHASE_MATCH_END, PHASE_ROUND_END, createWorld, startMatch, startRound, stepWorld,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_HEAVY, ACTION_JUMP, ACTION_LIGHT, ACTION_PAUSE,
  ACTION_RESTART, createInput,
} from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** Seconds the FIGHT! banner stays up after the intro ends. */
const FIGHT_BANNER_SECONDS = 0.6;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
const renderer = createRenderer(canvas);
const audio = createAudio();

// Headless runs surface script errors in the title, where a test can read them.
window.addEventListener('error', (event) => {
  document.title = `ERROR: ${event.message}`;
});
window.__world = world;

function runShot(name) {
  const scene = stageShot(name, world, seed);
  // Paint once synchronously so the frame exists even if the headless
  // runner's virtual time never drives a second animation frame, then paint
  // twice more through rAF (the canvas is live, not a still) before flagging.
  renderer.draw(world, scene.screen);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let paused = false;
  let fightBannerT = 0;
  let lastPhase = world.phase;

  function announce(message) {
    status.textContent = message;
  }

  function screenFor() {
    if (paused) return 'paused';
    if (world.phase === PHASE_INTRO) return 'intro';
    if (world.phase === PHASE_FIGHT) return fightBannerT > 0 ? 'fightStart' : 'play';
    if (world.phase === PHASE_ROUND_END) {
      return world.timer <= 0 && world.roundWinner >= 0 && world.fighters[1 - world.roundWinner].hp > 0 ? 'timeUp' : 'ko';
    }
    if (world.phase === PHASE_MATCH_END) return 'matchEnd';
    return 'play';
  }

  function handleMatchKeys() {
    const actions = input.matchActions();
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (world.phase === PHASE_INTRO) {
        world.phase = PHASE_FIGHT;
        world.phaseT = 0;
        fightBannerT = FIGHT_BANNER_SECONDS;
        audio.bell();
        announce('Fight!');
      } else if (world.phase === PHASE_ROUND_END) {
        if (world.matchWinner >= 0) {
          world.phase = PHASE_MATCH_END;
          world.phaseT = 0;
        } else {
          world.round += 1;
          startRound(world);
          lastPhase = world.phase;
        }
      } else if (world.phase === PHASE_MATCH_END) {
        startMatch(world);
        lastPhase = world.phase;
        announce(`Round ${world.round}. Press Enter to fight.`);
      }
    }
    if (actions & ACTION_RESTART) {
      audio.unlock();
      if (world.phase === PHASE_FIGHT || world.phase === PHASE_ROUND_END || world.phase === PHASE_INTRO) {
        startRound(world);
        lastPhase = world.phase;
        announce(`Round ${world.round} restarted. Press Enter to fight.`);
      }
    }
    if (actions & ACTION_PAUSE) {
      if (world.phase === PHASE_FIGHT || world.phase === PHASE_INTRO) {
        paused = !paused;
        announce(paused ? 'Paused.' : 'Playing.');
      }
    }
  }

  function stepOnce() {
    const intents = [0, 1].map((player) => {
      const actions = input.actions(player);
      return {
        move: input.move(player),
        blocking: input.blocking(player),
        light: Boolean(actions & ACTION_LIGHT),
        heavy: Boolean(actions & ACTION_HEAVY),
        jump: Boolean(actions & ACTION_JUMP),
      };
    });
    const events = stepWorld(world, intents, STEP);
    if (events & EVENT_HIT) {
      const heavy = world.fighters.some((f) => f.state === 'attack' && f.attackKind === 'heavy');
      audio.hit(heavy);
    }
    if (events & EVENT_BLOCK) audio.block();
    if (events & EVENT_JUMP) audio.jump();
    if (events & EVENT_KO) {
      audio.ko();
      const winner = world.fighters[world.roundWinner];
      announce(`${winner.def.name} takes round ${world.round}.`);
    }
    if (lastPhase === PHASE_INTRO && world.phase === PHASE_FIGHT) {
      fightBannerT = FIGHT_BANNER_SECONDS;
      audio.bell();
      announce('Fight!');
    }
    if (lastPhase === PHASE_ROUND_END && world.phase === PHASE_MATCH_END) {
      audio.win();
      const winner = world.fighters[world.matchWinner];
      announce(`${winner.def.name} wins the match.`);
    }
    lastPhase = world.phase;
  }

  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleMatchKeys();
    if (!paused) {
      while (accumulator >= STEP) {
        stepOnce();
        accumulator -= STEP;
        if (fightBannerT > 0) fightBannerT -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screenFor());
    input.endFrame();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.phase === PHASE_FIGHT) {
      paused = true;
      announce('Paused.');
    }
  });

  announce('Ember and Tide. Round 1. Press Enter to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
