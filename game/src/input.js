// Keyboard input: held keys for movement, edge-triggered actions for attacks,
// jump, confirm and restart. One input object serves both fighters plus the
// match-level keys.

import { CONTROLS } from './config.js';

const ACTION_LIGHT = 1;
const ACTION_HEAVY = 2;
const ACTION_JUMP = 4;
const ACTION_CONFIRM = 8;
const ACTION_RESTART = 16;
const ACTION_PAUSE = 32;

export { ACTION_LIGHT, ACTION_HEAVY, ACTION_JUMP, ACTION_CONFIRM, ACTION_RESTART, ACTION_PAUSE };

export function createInput() {
  const held = new Set();
  const pressed = new Set();

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
    // The game owns these keys while it has focus: no page scroll on arrows/space.
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => held.clear());

  function moveOf(control) {
    let move = 0;
    if (held.has(control.left)) move -= 1;
    if (held.has(control.right)) move += 1;
    return move;
  }

  function actionsOf(control) {
    let actions = 0;
    if (pressed.has(control.light)) actions |= ACTION_LIGHT;
    if (pressed.has(control.heavy)) actions |= ACTION_HEAVY;
    if (pressed.has(control.jump)) actions |= ACTION_JUMP;
    return actions;
  }

  return {
    /** -1, 0 or 1 for a fighter's walk direction this frame. */
    move(player) {
      return moveOf(player === 0 ? CONTROLS.p1 : CONTROLS.p2);
    },
    /** Whether a fighter is holding block this frame. */
    blocking(player) {
      return held.has(player === 0 ? CONTROLS.p1.block : CONTROLS.p2.block);
    },
    /** Edge-triggered attack/jump actions for a fighter, consumed on read. */
    actions(player) {
      return actionsOf(player === 0 ? CONTROLS.p1 : CONTROLS.p2);
    },
    /** Match-level keys, consumed on read. */
    matchActions() {
      let actions = 0;
      if (pressed.has(CONTROLS.confirm)) actions |= ACTION_CONFIRM;
      if (pressed.has(CONTROLS.restart)) actions |= ACTION_RESTART;
      if (pressed.has(CONTROLS.pause)) actions |= ACTION_PAUSE;
      return actions;
    },
    /** Drop this frame's edge-triggered presses; called once per frame. */
    endFrame() {
      pressed.clear();
    },
    /** For tests and scripted play: pretend a key is held or pressed. */
    inject(code, down) {
      if (down) {
        held.add(code);
        pressed.add(code);
      } else {
        held.delete(code);
      }
    },
  };
}
