// Opponent and teammate AI for EMBER CUP. One clear job: decide where every
// player who is not under the user's control runs, and when the AI shoots,
// passes or dives. The user drives one Ember outfielder; everyone else is here.
import {
  PITCH, PITCH_CX, PITCH_CY, GOAL_TOP, GOAL_BOT, AI_SPEED, GK_SPEED,
  WALK_SPEED, SPRINT_SPEED,
} from './config.js';
import { clamp, dist, angleTo, rngChance } from './random.js';
import {
  carrierOf, nearestPlayer, opponentGoalX, ownGoalX,
} from './world.js';
import { doPass, doShot, movePlayer, takePossession } from './physics.js';

function steerToward(p, tx, ty, speed, dt) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 4) { p.vx = 0; p.vy = 0; return; }
  const ang = angleTo(p.x, p.y, tx, ty);
  const step = Math.min(speed, d / Math.max(dt, 0.001));
  p.vx = Math.cos(ang) * step;
  p.vy = Math.sin(ang) * step;
  p.face = ang;
}

function driftHome(p, dt, speed) {
  steerToward(p, p.homeX, p.homeY, speed, dt);
}

// A loose ball is chased by the nearest outfielder of each side.
function chaseLooseBall(game, p, dt) {
  const b = game.ball;
  steerToward(p, b.x + b.vx * 0.15, b.y + b.vy * 0.15, AI_SPEED * 1.12, dt);
}

export function updateAi(game, dt) {
  const carrier = carrierOf(game);
  const ballTeam = carrier ? carrier.team : game.ball.lastTouch;
  for (const p of game.players) {
    if (p.slideTimer > 0) { movePlayer(game, p, dt); continue; }
    if (p === game.controlled) continue; // the user drives this one
    if (p.role === 'GK') { updateGoalkeeper(game, p, dt); continue; }
    if (game.phase !== 'play') { driftHome(p, dt, AI_SPEED * 0.7); movePlayer(game, p, dt); continue; }

    if (!carrier && game.ball.free) { chaseLooseBall(game, p, dt); movePlayer(game, p, dt); continue; }

    if (carrier && carrier.team === p.team) {
      updateAttackSupport(game, p, carrier, dt);
    } else if (carrier) {
      updateDefence(game, p, carrier, dt);
    } else {
      driftHome(p, dt, AI_SPEED);
    }
    movePlayer(game, p, dt);
  }
  updateAiCarrier(game, dt);
}

// Teammates of the carrier make runs into space: push up the pitch, spread
// wide, and one of them always offers a forward passing lane.
function updateAttackSupport(game, p, carrier, dt) {
  const teamAttacksRight = p.team === 'ember';
  const dir = teamAttacksRight ? 1 : -1;
  // Target: home slot pushed toward the opponent goal, spread by index.
  const push = 150;
  const tx = clamp(p.homeX + dir * push, PITCH.x + 40, PITCH.x + PITCH.w - 40);
  const spread = (p.index % 2 === 0 ? 1 : -1) * 40;
  const ty = clamp(p.homeY + spread, PITCH.y + 40, PITCH.y + PITCH.h - 40);
  // If the carrier is stuck near a touchline, the nearest mate comes short.
  const nearBall = dist(p.x, p.y, carrier.x, carrier.y) < 260;
  if (nearBall && p.index === 4) {
    steerToward(p, carrier.x + dir * 130, carrier.y + (p.y < PITCH_CY ? -90 : 90), AI_SPEED, dt);
    return;
  }
  steerToward(p, tx, ty, AI_SPEED * 0.9, dt);
}

// Defenders: the nearest presses the carrier, the rest mark an opponent or
// drop back toward their own goal.
function updateDefence(game, p, carrier, dt) {
  const presser = nearestPlayer(game, p.team, carrier.x, carrier.y, 'OUT');
  if (p === presser) {
    steerToward(p, carrier.x, carrier.y, AI_SPEED * 1.14, dt);
    // A presser close enough steals the ball outright now and then.
    if (dist(p.x, p.y, carrier.x, carrier.y) < 26 && rngChance(game.rng, 0.012)) {
      takePossession(game, p);
    }
    return;
  }
  // Mark the nearest opponent outfielder, staying goal-side of them.
  const opp = nearestPlayer(game, carrier.team, p.homeX, p.homeY, 'OUT');
  const gx = ownGoalX(game, p.team);
  if (opp) {
    const mx = opp.x + (gx - opp.x) * 0.16;
    const my = opp.y + (PITCH_CY - opp.y) * 0.1;
    steerToward(p, mx, my, AI_SPEED, dt);
  } else {
    driftHome(p, dt, AI_SPEED);
  }
}

// The goalkeeper holds his line, tracks the ball's height, and dives when a
// shot comes in fast. He also claims slow balls that roll into his box.
function updateGoalkeeper(game, p, dt) {
  const b = game.ball;
  const gx = ownGoalX(game, p.team);
  const lineX = p.team === 'ember' ? PITCH.x + 24 : PITCH.x + PITCH.w - 24;
  const shotComing = b.free && b.shot && Math.hypot(b.vx, b.vy) > 560
    && ((p.team === 'ember' && b.vx < 0) || (p.team === 'tide' && b.vx > 0));
  if (shotComing && Math.abs(b.x - gx) < 420) {
    // Dive: sprint at the ball's line to cut it off.
    const ty = clamp(b.y + b.vy * 0.12, GOAL_TOP - 10, GOAL_BOT + 10);
    steerToward(p, b.x, ty, GK_SPEED * 1.5, dt);
    if (dist(p.x, p.y, b.x, b.y) < 30) takePossession(game, p);
    return;
  }
  if (b.free && !b.shot && dist(p.x, p.y, b.x, b.y) < 130 && Math.abs(b.x - gx) < 190) {
    steerToward(p, b.x, b.y, GK_SPEED, dt);
    if (dist(p.x, p.y, b.x, b.y) < 26) takePossession(game, p);
    return;
  }
  const ty = clamp(b.y, GOAL_TOP + 6, GOAL_BOT - 6);
  steerToward(p, lineX, PITCH_CY + (ty - PITCH_CY) * 0.72, GK_SPEED, dt);
}

// The AI ball carrier (always a Tide player in practice, since Ember's
// carrier is user-controlled): dribble upfield, pass when pressed, shoot
// when the goal is in range.
function updateAiCarrier(game, dt) {
  const carrier = carrierOf(game);
  if (!carrier || carrier.team === 'ember' || game.phase !== 'play') return;
  const gx = opponentGoalX(game, carrier.team);
  const goalDist = dist(carrier.x, carrier.y, gx, PITCH_CY);
  const presser = nearestPlayer(game, 'ember', carrier.x, carrier.y, 'OUT');
  const pressed = presser && dist(presser.x, presser.y, carrier.x, carrier.y) < 74;
  if (goalDist < 300 && rngChance(game.rng, 0.05)) {
    doShot(game, carrier, 0.45 + game.rng() * 0.4);
    return;
  }
  if (pressed && rngChance(game.rng, 0.09)) {
    doPass(game, carrier);
    return;
  }
  // Dribble: toward goal, veering away from the nearest presser.
  let tx = gx;
  let ty = PITCH_CY + (carrier.y < PITCH_CY ? 60 : -60) * (carrier.index % 2 === 0 ? 1 : -1);
  if (presser) {
    const away = angleTo(presser.x, presser.y, carrier.x, carrier.y);
    tx = carrier.x + Math.cos(away) * 120 + (gx - carrier.x) * 0.4;
    ty = carrier.y + Math.sin(away) * 120;
  }
  const ang = angleTo(carrier.x, carrier.y, clamp(tx, PITCH.x + 30, PITCH.x + PITCH.w - 30), clamp(ty, PITCH.y + 30, PITCH.y + PITCH.h - 30));
  carrier.vx = Math.cos(ang) * WALK_SPEED * 0.94;
  carrier.vy = Math.sin(ang) * WALK_SPEED * 0.94;
  carrier.face = ang;
  movePlayer(game, carrier, dt);
}

// The user's player: driven from input, with sprint, slide and stamina.
export function updateControlled(game, input, dt) {
  const p = game.controlled;
  if (!p || game.phase !== 'play' || game.paused) return;
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const moving = mx !== 0 || my !== 0;
  const wantSprint = input.sprint && p.stamina > 1 && moving;
  p.sprinting = wantSprint;
  const speed = wantSprint ? SPRINT_SPEED : WALK_SPEED;
  if (p.slideTimer > 0) {
    // A slide keeps its own momentum; the player cannot steer mid-slide.
    movePlayer(game, p, dt);
    return;
  }
  if (moving) {
    const len = Math.hypot(mx, my);
    p.vx = (mx / len) * speed;
    p.vy = (my / len) * speed;
    p.face = Math.atan2(my, mx);
  } else {
    p.vx = 0;
    p.vy = 0;
  }
  movePlayer(game, p, dt);
}
