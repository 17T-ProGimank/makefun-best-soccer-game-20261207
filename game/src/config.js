// EMBER CUP: Sunset Derby — constants, palette, teams, formations, match length.
// One clear job: every tunable number for the game lives here and nowhere else.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// Pitch rectangle (the stands sit above and below it).
export const PITCH = { x: 40, y: 140, w: 1200, h: 560 };
export const PITCH_CX = PITCH.x + PITCH.w / 2;
export const PITCH_CY = PITCH.y + PITCH.h / 2;

// Goals: left goal is Tide's, right goal is Ember's target. Mouth height 140.
export const GOAL_MOUTH = 140;
export const GOAL_DEPTH = 26;
export const GOAL_TOP = PITCH_CY - GOAL_MOUTH / 2;
export const GOAL_BOT = PITCH_CY + GOAL_MOUTH / 2;
export const CROSSBAR_Z = 42; // a ball higher than this at the line sails over the bar

export const MATCH_SECONDS = 120; // 2:00 on the clock
export const PLAYER_R = 13;
export const BALL_R = 8;

export const WALK_SPEED = 175; // px per second
export const SPRINT_SPEED = 268;
export const AI_SPEED = 168;
export const GK_SPEED = 205;
export const PASS_SPEED = 540;
export const SHOT_BASE_SPEED = 520;
export const SHOT_MAX_SPEED = 1080;
export const SHOT_CHARGE_SECONDS = 0.85;
export const TACKLE_SPEED = 430;
export const TACKLE_COOLDOWN = 1.2;
export const TACKLE_STAMINA_COST = 15;
export const SPRINT_DRAIN = 30; // stamina per second while sprinting
export const STAMINA_REGEN = 16; // per second while not sprinting
export const STAMINA_REGEN_MOVING = 9;

export const TEAMS = {
  ember: {
    key: 'ember',
    name: 'EMBER FC',
    short: 'EMB',
    kit: '#ff5a3c', // coral / orange
    kitDark: '#c22e14',
    trim: '#ffd166',
    attacksRight: true,
    home: true,
  },
  tide: {
    key: 'tide',
    name: 'TIDE FC',
    short: 'TID',
    kit: '#14b8a6', // teal
    kitDark: '#0b6e63',
    trim: '#a5f3fc',
    attacksRight: false,
    home: false,
  },
};

// Outfield formation slots, as fractions of the pitch from a team's own goal
// (u: 0 = own goal line, 1 = opponent goal line; v: 0 = top touchline, 1 = bottom).
// Four outfielders per side: [slot0, slot1, slot2, slot3].
export const FORMATIONS = {
  balanced: {
    label: 'Balanced 2-2',
    slots: [
      { u: 0.22, v: 0.28 },
      { u: 0.22, v: 0.72 },
      { u: 0.55, v: 0.3 },
      { u: 0.55, v: 0.7 },
    ],
  },
  attacking: {
    label: 'Attacking 1-3',
    slots: [
      { u: 0.25, v: 0.5 },
      { u: 0.58, v: 0.22 },
      { u: 0.62, v: 0.5 },
      { u: 0.58, v: 0.78 },
    ],
  },
  defensive: {
    label: 'Defensive 3-1',
    slots: [
      { u: 0.18, v: 0.22 },
      { u: 0.18, v: 0.5 },
      { u: 0.18, v: 0.78 },
      { u: 0.5, v: 0.5 },
    ],
  },
};
export const FORMATION_KEYS = ['balanced', 'attacking', 'defensive'];

export const PALETTE = {
  skyTop: '#2b1a4e',
  skyMid: '#b3406b',
  skyLow: '#ff8a3d',
  standTop: '#241239',
  standBottom: '#1c0f30',
  pitchA: '#3f9e4d',
  pitchB: '#379144',
  line: 'rgba(255,255,255,0.92)',
  net: 'rgba(255,255,255,0.75)',
  hudBg: 'rgba(16,10,32,0.88)',
  hudText: '#ffffff',
  accent: '#ffd166',
  ball: '#ffffff',
};
