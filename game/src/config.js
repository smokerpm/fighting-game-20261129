// Ember & Tide — Duel of Two Fists.
// Every tuning number and colour in one place. The arena is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends
// on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 596 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds a round lasts before the higher health wins it. */
export const ROUND_SECONDS = 60;

/** Round wins needed to take the match. */
export const WINS_TO_TAKE_MATCH = 2;

/** Fighter health. */
export const MAX_HP = 100;

/** Gravity, px/s^2. */
export const GRAVITY = 2600;

/** Walk speed, px/s. */
export const WALK_SPEED = 300;

/** Jump velocity, px/s (up is negative). */
export const JUMP_VELOCITY = -880;

/** How far apart the fighters stand when a round starts. */
export const START_GAP = 340;

/** Fighter body: half-width and height used for movement and push-out. */
export const BODY = { halfWidth: 34, height: 148 };

/**
 * Attacks, in frames at 60 fps. A swing is: startup frames (no hitbox yet),
 * active frames (the hitbox is out), recovery frames (cannot act). Damage is
 * dealt once per swing. Blocked hits deal chip damage and no hitstun.
 */
export const ATTACKS = {
  light: {
    startup: 6, active: 4, recovery: 10,
    range: 96, damage: 6, chip: 1,
    knockback: 150, hitstun: 0.28, blockstun: 0.16,
    hitstop: 0.05, shake: 3,
  },
  heavy: {
    startup: 13, active: 5, recovery: 19,
    range: 116, damage: 14, chip: 2,
    knockback: 320, hitstun: 0.5, blockstun: 0.28,
    hitstop: 0.1, shake: 7,
  },
};

/** Per-fighter flavour on top of ATTACKS: reach and speed tweaks. */
export const FIGHTERS = {
  raka: {
    id: 'raka',
    name: 'RAKA',
    title: 'the Ember Fist',
    // Raka is the quicker of the two: his jab comes out a frame sooner.
    light: { startup: 5 },
    heavy: { range: 108 },
    walkSpeed: 320,
    colors: {
      skin: '#e8a06a', gi: '#d63c1e', giDark: '#8f1f0e', belt: '#ffb347',
      trim: '#ffd97a', hair: '#1c1210', band: '#ffcf3d', accent: '#ff7a2f',
    },
  },
  nara: {
    id: 'nara',
    name: 'NARA',
    title: 'the Tide Guard',
    // Nara reaches further: her kick covers more ground, her heavy is slower.
    light: { range: 108 },
    heavy: { startup: 15, range: 128 },
    walkSpeed: 285,
    colors: {
      skin: '#c98d5f', gi: '#0e7d8c', giDark: '#07525e', belt: '#7ef0e0',
      trim: '#b8fff2', hair: '#101a1c', band: '#7ef0e0', accent: '#2ec5d3',
    },
  },
};

/** Keyboard controls, as KeyboardEvent.code values. */
export const CONTROLS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', light: 'KeyF', heavy: 'KeyG' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', light: 'Comma', heavy: 'Period' },
  confirm: 'Enter',
  restart: 'KeyR',
  pause: 'KeyP',
};

export const PALETTE = {
  skyTop: '#2b1e4d',
  skyMid: '#7a3b5e',
  skyLow: '#e2703a',
  sun: '#ffd97a',
  sunCore: '#fff3c4',
  mountainFar: '#4a2b52',
  mountainNear: '#33203f',
  sea: '#1d3a52',
  seaLight: '#2e5a74',
  pier: '#3a2c22',
  pierTop: '#5a4632',
  pierEdge: '#7a5f43',
  torch: '#ffb347',
  text: '#fff6e8',
  muted: '#d8c3a5',
  hudBack: 'rgba(12, 8, 18, 0.72)',
  hudBorder: '#8a6a4a',
  hpFull: '#ffd23d',
  hpMid: '#ff9a2f',
  hpLow: '#ff4b2e',
  hpGhost: '#ffffff',
  hpEmpty: '#3a2430',
  spark: '#ffe9a3',
  sparkHot: '#ff7a2f',
  blockSpark: '#9be8ff',
  ko: '#ff2e3e',
  shadow: 'rgba(0, 0, 0, 0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const DISPLAY_FONT = '"Arial Black", "Segoe UI", system-ui, sans-serif';
