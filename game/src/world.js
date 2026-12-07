// Match state for EMBER CUP. One clear job: teams, players, formations, the
// clock, the score, stats and possession — everything the other modules read
// and mutate, but no rendering and no physics of its own.
import {
  PITCH, PITCH_CX, PITCH_CY, GOAL_TOP, GOAL_BOT, MATCH_SECONDS,
  TEAMS, FORMATIONS, FORMATION_KEYS, PLAYER_R,
} from './config.js';
import { makeRng, clamp, dist } from './random.js';

export function makePlayer(teamKey, index, role, number) {
  return {
    team: teamKey,
    index,
    role, // 'GK' or 'OUT'
    number,
    x: 0, y: 0,
    vx: 0, vy: 0,
    face: teamKey === 'ember' ? 0 : Math.PI, // facing angle
    stamina: 100,
    sprinting: false,
    slideTimer: 0,
    tackleCooldown: 0,
    homeX: 0, homeY: 0, // formation slot, recomputed on formation change
    hasBall: false,
  };
}

export function formationSlot(teamKey, formationKey, slotIndex, forGk) {
  const team = TEAMS[teamKey];
  const form = FORMATIONS[formationKey];
  if (forGk) {
    const gx = team.attacksRight ? PITCH.x + 26 : PITCH.x + PITCH.w - 26;
    return { x: gx, y: PITCH_CY };
  }
  const slot = form.slots[slotIndex];
  const u = team.attacksRight ? slot.u : 1 - slot.u;
  return {
    x: PITCH.x + u * PITCH.w,
    y: PITCH.y + slot.v * PITCH.h,
  };
}

export function createGame(seed) {
  const rng = makeRng(seed);
  const game = {
    seed,
    rng,
    phase: 'title', // title | play | celebrate | throwin | fulltime | paused(overlay flag)
    paused: false,
    muted: false,
    clock: MATCH_SECONDS,
    score: { ember: 0, tide: 0 },
    stats: {
      shots: { ember: 0, tide: 0 },
      passes: { ember: 0, tide: 0 },
      passesDone: { ember: 0, tide: 0 },
      possession: { ember: 0, tide: 0 }, // seconds
    },
    players: [],
    ball: {
      x: PITCH_CX, y: PITCH_CY, z: 0,
      vx: 0, vy: 0, vz: 0,
      lastTouch: 'ember',
      free: false, // true while travelling after a pass/shot (no carrier)
      passTarget: null,
      shot: false,
    },
    controlled: null, // the Ember outfielder the player drives
    formation: 'balanced',
    banner: null, // { text, sub, timer, kind }
    bannerTimer: 0,
    confetti: [],
    crowdWave: 0, // 0 = calm; >0 = wave travelling, seconds left
    cheer: 0,
    goalScorer: null,
    restartTimer: 0, // counts down after a goal before kickoff reset
    deadBallTimer: 0, // throw-in / goal-kick / corner pause
    deadBall: null, // { kind, team, x, y }
    shotCharge: 0, // 0..1 while the player holds the shot key
    charging: false,
    message: null,
    messageTimer: 0,
    elapsed: 0,
    crowd: [], // pre-rolled crowd dots {x,y,color,phase}
    shotScene: null,
  };
  for (const teamKey of ['ember', 'tide']) {
    game.players.push(makePlayer(teamKey, 0, 'GK', 1));
    for (let i = 0; i < 4; i++) {
      game.players.push(makePlayer(teamKey, i + 1, 'OUT', i + 2));
    }
  }
  // Pre-roll the crowd so it is identical for a given seed.
  const crowdColors = ['#ffd166', '#f4f1de', '#e07a5f', '#81b29a', '#f2cc8f', '#ffffff', '#ff9e7d'];
  for (let band = 0; band < 2; band++) {
    // Crowd lives in the dark stand bands only — never over the sky, the sun
    // or the scoreboard — so the stands read as a crowd, not static.
    const y0 = band === 0 ? 100 : PITCH.y + PITCH.h + 26;
    const y1 = band === 0 ? PITCH.y - 10 : 784;
    for (let x = 26; x < 1256; x += 16) {
      for (let y = y0; y < y1; y += 18) {
        game.crowd.push({
          x: x + (rng() - 0.5) * 8,
          y: y + (rng() - 0.5) * 8,
          color: crowdColors[Math.floor(rng() * crowdColors.length)],
          phase: rng() * Math.PI * 2,
          size: 1.8 + rng() * 1.4,
        });
      }
    }
  }
  applyFormation(game);
  resetKickoff(game, 'ember');
  return game;
}

export function applyFormation(game) {
  for (const p of game.players) {
    const slot = formationSlot(p.team, p.team === 'ember' ? game.formation : 'balanced', p.index - 1, p.role === 'GK');
    p.homeX = slot.x;
    p.homeY = slot.y;
  }
}

export function setFormation(game, key) {
  if (!FORMATION_KEYS.includes(key)) return false;
  game.formation = key;
  applyFormation(game);
  game.message = 'Formation: ' + FORMATIONS[key].label;
  game.messageTimer = 2.2;
  return true;
}

export function resetKickoff(game, possessingTeam) {
  for (const p of game.players) {
    const slot = formationSlot(p.team, p.team === 'ember' ? game.formation : 'balanced', p.index - 1, p.role === 'GK');
    // Kickoff shape: pull the two midfielders in toward the centre spot.
    let x = slot.x;
    let y = slot.y;
    if (p.role === 'OUT' && p.index >= 3) {
      x = PITCH_CX + (p.team === 'ember' ? -70 : 70) * (p.index === 3 ? 1 : -1) * 0.4;
      y = PITCH_CY + (p.index === 3 ? -46 : 46);
    }
    p.x = x; p.y = y; p.vx = 0; p.vy = 0;
    p.stamina = Math.max(p.stamina, 60);
    p.slideTimer = 0;
    p.hasBall = false;
  }
  game.ball.x = PITCH_CX;
  game.ball.y = PITCH_CY;
  game.ball.z = 0;
  game.ball.vx = 0; game.ball.vy = 0; game.ball.vz = 0;
  game.ball.free = false;
  game.ball.passTarget = null;
  game.ball.shot = false;
  game.ball.lastTouch = possessingTeam;
  game.deadBall = null;
  game.deadBallTimer = 0;
  game.shotCharge = 0;
  game.charging = false;
  // The possessing team's central midfielder takes the kickoff.
  const taker = game.players.find(
    (p) => p.team === possessingTeam && p.role === 'OUT' && p.index === 3,
  );
  if (taker) {
    taker.x = PITCH_CX + (possessingTeam === 'ember' ? -16 : 16);
    taker.y = PITCH_CY;
    taker.hasBall = true;
  }
  if (possessingTeam === 'ember') switchControlTo(game, taker);
  else switchControlToNearestBall(game);
}

export function carrierOf(game) {
  return game.players.find((p) => p.hasBall) || null;
}

export function teamOfCarrier(game) {
  const c = carrierOf(game);
  return c ? c.team : null;
}

export function switchControlTo(game, player) {
  if (!player || player.team !== 'ember' || player.role !== 'GK') {
    if (player && player.team === 'ember') game.controlled = player;
    return;
  }
  game.controlled = player;
}

export function switchControlToNearestBall(game) {
  let best = null;
  let bestD = Infinity;
  for (const p of game.players) {
    if (p.team !== 'ember' || p.role === 'GK') continue;
    const d = dist(p.x, p.y, game.ball.x, game.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best) game.controlled = best;
}

export function nearestPlayer(game, teamKey, x, y, role) {
  let best = null;
  let bestD = Infinity;
  for (const p of game.players) {
    if (p.team !== teamKey) continue;
    if (role && p.role !== role) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function opponentGoalX(game, teamKey) {
  return TEAMS[teamKey].attacksRight ? PITCH.x + PITCH.w : PITCH.x;
}

export function ownGoalX(game, teamKey) {
  return TEAMS[teamKey].attacksRight ? PITCH.x : PITCH.x + PITCH.w;
}

export function awardGoal(game, scoringTeam) {
  game.score[scoringTeam]++;
  game.phase = 'celebrate';
  game.restartTimer = 2.6;
  game.crowdWave = 3.2;
  game.cheer = 1;
  game.goalScorer = scoringTeam;
  game.banner = { text: 'GOAL!', sub: TEAMS[scoringTeam].name + ' score at the Sunset Derby', kind: 'goal' };
  game.bannerTimer = 2.4;
  game.ball.free = false;
  spawnConfetti(game);
}

export function spawnConfetti(game) {
  const colors = ['#ffd166', '#ff5a3c', '#14b8a6', '#ffffff', '#f4f1de'];
  for (let i = 0; i < 130; i++) {
    game.confetti.push({
      x: PITCH_CX + (game.rng() - 0.5) * 420,
      y: PITCH_CY - 60 + (game.rng() - 0.5) * 160,
      vx: (game.rng() - 0.5) * 160,
      vy: 40 + game.rng() * 130,
      color: colors[Math.floor(game.rng() * colors.length)],
      size: 3 + game.rng() * 4,
      life: 2.2 + game.rng() * 0.8,
      spin: game.rng() * Math.PI * 2,
    });
  }
}

export function endMatch(game) {
  game.phase = 'fulltime';
  game.clock = 0;
  game.ball.vx = 0; game.ball.vy = 0;
  const e = game.score.ember;
  const t = game.score.tide;
  game.banner = {
    text: e > t ? 'EMBER WIN!' : e < t ? 'TIDE WIN!' : 'DRAW!',
    sub: 'Full time at the Sunset Derby',
    kind: 'fulltime',
  };
  game.bannerTimer = 999;
}

export function startMatch(game) {
  game.phase = 'play';
  game.clock = MATCH_SECONDS;
  game.score = { ember: 0, tide: 0 };
  game.stats = {
    shots: { ember: 0, tide: 0 },
    passes: { ember: 0, tide: 0 },
    passesDone: { ember: 0, tide: 0 },
    possession: { ember: 0, tide: 0 },
  };
  game.confetti = [];
  game.crowdWave = 0;
  game.banner = { text: 'KICK OFF!', sub: 'Ember FC vs Tide FC — 2:00 on the clock', kind: 'kickoff' };
  game.bannerTimer = 1.6;
  resetKickoff(game, 'ember');
}

export function updateClockAndStats(game, dt) {
  if (game.phase !== 'play') return;
  game.clock -= dt;
  game.elapsed += dt;
  const holder = teamOfCarrier(game) || game.ball.lastTouch;
  game.stats.possession[holder] += dt;
  if (game.clock <= 0) endMatch(game);
}

export function updateTimers(game, dt) {
  if (game.bannerTimer > 0) game.bannerTimer -= dt;
  if (game.messageTimer > 0) game.messageTimer -= dt;
  if (game.crowdWave > 0) game.crowdWave -= dt;
  if (game.cheer > 0) game.cheer = Math.max(0, game.cheer - dt * 0.35);
  for (const c of game.confetti) {
    c.life -= dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 60 * dt;
    c.spin += dt * 6;
  }
  game.confetti = game.confetti.filter((c) => c.life > 0 && c.y < 820);
  for (const p of game.players) {
    if (p.tackleCooldown > 0) p.tackleCooldown -= dt;
    if (p.slideTimer > 0) p.slideTimer -= dt;
    // Stamina: sprint drains, everything else regenerates.
    if (p.sprinting) p.stamina = Math.max(0, p.stamina - 30 * dt);
    else p.stamina = Math.min(100, p.stamina + (p.vx !== 0 || p.vy !== 0 ? 9 : 16) * dt);
  }
}

export function clampPlayerToPitch(p) {
  p.x = clamp(p.x, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
  p.y = clamp(p.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
}
