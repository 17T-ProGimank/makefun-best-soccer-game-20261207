// Ball physics for EMBER CUP. One clear job: the ball's movement, friction,
// post bounces, goal detection and every restart (throw-in, goal kick, corner).
// It also owns the three ball actions: pass, charged shot and slide tackle.
import {
  PITCH, PITCH_CX, PITCH_CY, GOAL_TOP, GOAL_BOT, CROSSBAR_Z,
  BALL_R, PLAYER_R, PASS_SPEED, SHOT_BASE_SPEED, SHOT_MAX_SPEED,
  TACKLE_SPEED, TACKLE_COOLDOWN, TACKLE_STAMINA_COST, AI_SPEED,
} from './config.js';
import { clamp, dist, angleTo } from './random.js';
import {
  carrierOf, nearestPlayer, opponentGoalX, ownGoalX, awardGoal,
  switchControlToNearestBall, switchControlTo,
} from './world.js';

const POSTS = [
  { x: PITCH.x, y: GOAL_TOP },
  { x: PITCH.x, y: GOAL_BOT },
  { x: PITCH.x + PITCH.w, y: GOAL_TOP },
  { x: PITCH.x + PITCH.w, y: GOAL_BOT },
];

export function stepBall(game, dt) {
  const b = game.ball;
  if (b.free || game.phase === 'celebrate' || game.phase === 'fulltime') {
    // Free ball: friction on the ground, gravity when lifted, then integrate.
    const drag = Math.exp(-1.05 * dt);
    b.vx *= drag;
    b.vy *= drag;
    if (b.z > 0 || b.vz !== 0) {
      b.vz -= 520 * dt; // gravity pulls a rising shot back down
      b.z += b.vz * dt;
      if (b.z <= 0) { b.z = 0; b.vz = 0; }
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    bounceOffPosts(game);
    checkGoalOrOut(game);
    checkReception(game);
  } else {
    // Carried ball rides with its carrier, just ahead of them.
    const c = carrierOf(game);
    if (c) {
      b.x = c.x + Math.cos(c.face) * (PLAYER_R + 9);
      b.y = c.y + Math.sin(c.face) * (PLAYER_R + 9);
      b.z = 0;
      b.vx = c.vx;
      b.vy = c.vy;
    }
  }
}

function bounceOffPosts(game) {
  const b = game.ball;
  for (const post of POSTS) {
    const d = dist(b.x, b.y, post.x, post.y);
    const min = BALL_R + 6;
    if (d < min && d > 0.01 && b.z < CROSSBAR_Z) {
      const nx = (b.x - post.x) / d;
      const ny = (b.y - post.y) / d;
      const dot = b.vx * nx + b.vy * ny;
      if (dot < 0) {
        b.vx -= 2 * dot * nx;
        b.vy -= 2 * dot * ny;
        b.vx *= 0.72;
        b.vy *= 0.72;
      }
      b.x = post.x + nx * min;
      b.y = post.y + ny * min;
      game.message = 'Off the post!';
      game.messageTimer = 1.1;
    }
  }
}

function checkGoalOrOut(game) {
  // Goals and restarts only count while the match is live: during a goal
  // celebration the ball sits in the net and must not score again.
  if (game.phase !== 'play') return;
  const b = game.ball;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.w;
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.h;

  // Goal detection: across the line, inside the mouth, under the bar.
  if (b.x < left - 4 && b.y > GOAL_TOP && b.y < GOAL_BOT && b.z < CROSSBAR_Z) {
    awardGoal(game, 'tide'); // Tide attack the left goal
    return;
  }
  if (b.x > right + 4 && b.y > GOAL_TOP && b.y < GOAL_BOT && b.z < CROSSBAR_Z) {
    awardGoal(game, 'ember');
    return;
  }
  // Over the goal line but outside the mouth: goal kick or corner.
  if (b.x < left || b.x > right) {
    const attackingRight = b.x > right;
    const attackingTeam = attackingRight ? 'ember' : 'tide';
    const defendingTeam = attackingRight ? 'tide' : 'ember';
    const corner = b.lastTouch === attackingTeam;
    const gx = attackingRight ? right : left;
    const gy = b.y < PITCH_CY ? top + 14 : bottom - 14;
    if (corner) {
      startDeadBall(game, 'corner', attackingTeam, gx, gy);
    } else {
      const kx = defendingTeam === 'ember' ? left + 130 : right - 130;
      startDeadBall(game, 'goalkick', defendingTeam, kx, PITCH_CY);
    }
    return;
  }
  // Over a touchline: throw-in to the team that did not touch it last.
  if (b.y < top || b.y > bottom) {
    const throwTeam = b.lastTouch === 'ember' ? 'tide' : 'ember';
    startDeadBall(game, 'throwin', throwTeam, clamp(b.x, left + 20, right - 20), b.y < top ? top + 4 : bottom - 4);
  }
}

function startDeadBall(game, kind, team, x, y) {
  const b = game.ball;
  b.x = clamp(x, PITCH.x + 6, PITCH.x + PITCH.w - 6);
  b.y = clamp(y, PITCH.y + 6, PITCH.y + PITCH.h - 6);
  b.z = 0;
  b.vx = 0; b.vy = 0; b.vz = 0;
  b.free = false;
  b.passTarget = null;
  b.shot = false;
  game.deadBall = { kind, team, x: b.x, y: b.y };
  game.deadBallTimer = 0.9;
  game.phase = 'throwin';
  const taker = nearestPlayer(game, team, b.x, b.y, 'OUT');
  if (taker) {
    taker.x = clamp(b.x + (team === 'ember' ? -26 : 26), PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
    taker.y = clamp(b.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
    taker.hasBall = true;
  }
  const label = kind === 'throwin' ? 'Throw-in' : kind === 'corner' ? 'Corner' : 'Goal kick';
  game.message = label + ' — ' + (team === 'ember' ? 'Ember FC' : 'Tide FC');
  game.messageTimer = 1.6;
}

export function resumeFromDeadBall(game) {
  if (!game.deadBall) return;
  const team = game.deadBall.team;
  game.deadBall = null;
  game.phase = 'play';
  if (team === 'ember') {
    const c = carrierOf(game);
    if (c) switchControlTo(game, c);
    else switchControlToNearestBall(game);
  }
}

function checkReception(game) {
  const b = game.ball;
  if (!b.free) return;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 620 && !b.shot) return; // too hot to trap yet; let it run on
  for (const p of game.players) {
    if (dist(p.x, p.y, b.x, b.y) < PLAYER_R + BALL_R + 4) {
      // A goalkeeper can only smother a shot if it is slow or close to him.
      if (p.role === 'GK' && b.shot && speed > 700 && dist(p.x, p.y, b.x, b.y) > 16) continue;
      takePossession(game, p);
      return;
    }
  }
  // A spent ball that stops dead is picked up by the nearest player.
  if (speed < 24 && b.z === 0) {
    const near = nearestPlayer(game, b.lastTouch, b.x, b.y, 'OUT')
      || nearestPlayer(game, b.lastTouch, b.x, b.y);
    if (near && dist(near.x, near.y, b.x, b.y) < 60) takePossession(game, near);
  }
}

export function takePossession(game, player) {
  const prev = carrierOf(game);
  if (prev) prev.hasBall = false;
  const b = game.ball;
  player.hasBall = true;
  b.free = false;
  b.passTarget = null;
  b.shot = false;
  b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0;
  b.lastTouch = player.team;
  if (player.team === 'ember') switchControlTo(game, player);
}

// ---- the three ball actions ----

export function doPass(game, player, targetX, targetY) {
  if (!player || !player.hasBall) return false;
  const b = game.ball;
  let target = null;
  if (targetX !== undefined && targetY !== undefined) {
    // Mouse pass: the teammate nearest the clicked point, else the point itself.
    target = nearestPlayer(game, player.team, targetX, targetY, 'OUT');
    if (target && target !== player && dist(target.x, target.y, targetX, targetY) < 190) {
      return passTo(game, player, target);
    }
    // No teammate near the click: roll the ball toward the point.
    const ang = angleTo(player.x, player.y, targetX, targetY);
    releaseBall(game, player, ang, PASS_SPEED * 0.8, 0);
    game.stats.passes[player.team]++;
    return true;
  }
  // Keyboard pass: best teammate in the facing direction.
  let best = null;
  let bestScore = -Infinity;
  const fx = Math.cos(player.face);
  const fy = Math.sin(player.face);
  for (const mate of game.players) {
    if (mate.team !== player.team || mate === player || mate.role === 'GK') continue;
    const dx = mate.x - player.x;
    const dy = mate.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 30 || d > 620) continue;
    const align = (dx * fx + dy * fy) / d; // 1 = dead ahead
    const score = align * 2 - d / 620;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  if (!best) return false;
  return passTo(game, player, best);
}

function passTo(game, player, target) {
  const b = game.ball;
  const lead = 0.28; // lead the receiver's run
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const ang = angleTo(player.x, player.y, tx, ty);
  releaseBall(game, player, ang, PASS_SPEED, 0);
  b.passTarget = target;
  game.stats.passes[player.team]++;
  if (target.team === 'ember') switchControlTo(game, target);
  return true;
}

export function doShot(game, player, charge, aimX, aimY) {
  if (!player || !player.hasBall) return false;
  const b = game.ball;
  const gx = opponentGoalX(game, player.team);
  let gy = PITCH_CY;
  if (aimX !== undefined && aimY !== undefined) {
    // Aim with the mouse: blend the goal centre toward the click's height.
    const t = clamp((aimY - GOAL_TOP) / (GOAL_BOT - GOAL_TOP), 0, 1);
    gy = GOAL_TOP + 18 + t * (GOAL_BOT - GOAL_TOP - 36);
  } else if (Math.abs(Math.sin(player.face)) > 0.35) {
    gy = PITCH_CY + Math.sin(player.face) * 52;
  }
  const ang = angleTo(player.x, player.y, gx, gy);
  const speed = SHOT_BASE_SPEED + (SHOT_MAX_SPEED - SHOT_BASE_SPEED) * charge;
  const lift = 60 + 260 * charge; // a charged shot rises off the turf
  releaseBall(game, player, ang, speed, lift);
  b.shot = true;
  game.stats.shots[player.team]++;
  return true;
}

function releaseBall(game, player, angle, speed, lift) {
  const b = game.ball;
  player.hasBall = false;
  b.free = true;
  b.shot = false;
  b.passTarget = null;
  b.vx = Math.cos(angle) * speed;
  b.vy = Math.sin(angle) * speed;
  b.vz = lift;
  b.z = 0.5;
  b.lastTouch = player.team;
  // Nudge the ball clear of the kicker so it is not instantly re-trapped.
  b.x = player.x + Math.cos(angle) * (PLAYER_R + BALL_R + 2);
  b.y = player.y + Math.sin(angle) * (PLAYER_R + BALL_R + 2);
}

export function doTackle(game, player) {
  if (!player || player.tackleCooldown > 0 || player.stamina < TACKLE_STAMINA_COST) return false;
  player.tackleCooldown = TACKLE_COOLDOWN;
  player.stamina -= TACKLE_STAMINA_COST;
  player.slideTimer = 0.28;
  const carrier = carrierOf(game);
  const ang = carrier && carrier.team !== player.team
    ? angleTo(player.x, player.y, carrier.x, carrier.y)
    : player.face;
  player.vx = Math.cos(ang) * TACKLE_SPEED;
  player.vy = Math.sin(ang) * TACKLE_SPEED;
  // A slide that reaches the ball carrier wins it.
  if (carrier && carrier.team !== player.team && dist(player.x, player.y, carrier.x, carrier.y) < 46) {
    takePossession(game, player);
    game.message = 'Won it back!';
    game.messageTimer = 1.2;
    return true;
  }
  return true;
}

// Keep a player inside the pitch and stop them sticking to a wall.
export function movePlayer(game, p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const m = 6;
  if (p.x < PITCH.x + m) { p.x = PITCH.x + m; p.vx = 0; }
  if (p.x > PITCH.x + PITCH.w - m) { p.x = PITCH.x + PITCH.w - m; p.vx = 0; }
  if (p.y < PITCH.y + m) { p.y = PITCH.y + m; p.vy = 0; }
  if (p.y > PITCH.y + PITCH.h - m) { p.y = PITCH.y + PITCH.h - m; p.vy = 0; }
}

// Separate overlapping players so the pack never collapses into one dot.
export function separatePlayers(game) {
  const ps = game.players;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i];
      const b = ps[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}
