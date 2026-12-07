// Game loop, shot staging and self-test for EMBER CUP. One clear job: own
// the frame — read input, step the world, draw it — plus the deterministic
// ?shot= scenes for screenshots and the ?selftest=1 headless checks.
import { VIEW_W, VIEW_H, MATCH_SECONDS, SHOT_CHARGE_SECONDS } from './config.js';
import { clamp } from './random.js';
import {
  createGame, startMatch, resetKickoff, setFormation, endMatch,
  switchControlToNearestBall, carrierOf, updateClockAndStats, updateTimers,
  awardGoal,
} from './world.js';
import { stepBall, doPass, doShot, doTackle, resumeFromDeadBall, separatePlayers } from './physics.js';
import { updateAi, updateControlled } from './ai.js';
import { createInput, consumeEdges } from './input.js';
import { drawGame } from './render.js';
import { createSound } from './sound.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotScene = params.get('shot');
const selftest = params.get('selftest') === '1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const sound = createSound();
const game = createGame(seed);
game.shotScene = shotScene;
window.__game = game; // debug handle for automated play-testing

let chargeStart = 0; // ms timestamp when the current shot charge began
let lastFrame = performance.now();

applyShotScene(game, shotScene);
if (selftest) runSelfTest();

requestAnimationFrame(frame);

function frame(now) {
  const dt = clamp((now - lastFrame) / 1000, 0, 0.05);
  lastFrame = now;
  tick(game, input, sound, dt, now);
  drawGame(ctx, game, input, now);
  consumeEdges(input);
  requestAnimationFrame(frame);
}

// One frame of game logic. Kept separate from rendering so the self-test can
// drive it headlessly with a fake input object.
export function tick(game, input, sound, dt, nowMs) {
  const now = nowMs || 0;

  // Global keys work in every phase.
  if (input.mutePressed) {
    game.muted = !game.muted;
    sound.muted = game.muted;
  }
  if (input.formationKey) setFormation(game, input.formationKey);

  if (game.phase === 'title') {
    if (input.enterPressed || input.clickPoint) {
      sound.click();
      sound.whistle(false);
      startMatch(game);
    }
    return;
  }
  if (game.phase === 'fulltime') {
    if (input.enterPressed || input.clickPoint) {
      sound.click();
      startMatch(game);
    }
    return;
  }
  if (input.pausePressed && game.phase === 'play') {
    game.paused = !game.paused;
    sound.click();
  }
  if (game.paused) return;

  // Goal celebration: confetti and crowd, then kick off again.
  if (game.phase === 'celebrate') {
    game.restartTimer -= dt;
    updateTimers(game, dt);
    stepBall(game, dt);
    if (game.restartTimer <= 0) {
      const conceded = game.goalScorer === 'ember' ? 'tide' : 'ember';
      resetKickoff(game, conceded);
      game.phase = 'play';
      game.banner = { text: 'KICK OFF!', sub: 'Back underway at the Sunset Derby', kind: 'kickoff' };
      game.bannerTimer = 1.2;
    }
    return;
  }
  // Dead ball (throw-in / goal kick / corner): brief pause, then resume.
  if (game.phase === 'throwin') {
    game.deadBallTimer -= dt;
    updateTimers(game, dt);
    if (game.deadBallTimer <= 0) resumeFromDeadBall(game);
    return;
  }

  // --- play phase ---
  updateClockAndStats(game, dt);
  if (game.phase !== 'play') return; // the clock just hit full time

  // Player actions.
  const controlled = game.controlled;
  if (input.passPressed && controlled && controlled.hasBall) {
    if (doPass(game, controlled)) { sound.pass(); game.stats.passesDone[controlled.team]++; }
  }
  if (input.clickPass && controlled && controlled.hasBall) {
    if (doPass(game, controlled, input.clickPass.x, input.clickPass.y)) {
      sound.pass();
      game.stats.passesDone[controlled.team]++;
    }
  }
  if (input.shotPressed && controlled && controlled.hasBall && !game.charging) {
    game.charging = true;
    chargeStart = now;
  }
  if (game.charging) {
    game.shotCharge = clamp((now - chargeStart) / 1000 / SHOT_CHARGE_SECONDS, 0, 1);
  }
  if (input.shotReleased && game.charging) {
    const held = (now - chargeStart) / 1000;
    const charge = clamp(held / SHOT_CHARGE_SECONDS, 0, 1);
    game.charging = false;
    game.shotCharge = 0;
    if (held < 0.22) {
      // A quick tap is a pass, not a shot.
      if (controlled && controlled.hasBall && doPass(game, controlled)) {
        sound.pass();
        game.stats.passesDone[controlled.team]++;
      }
    } else if (controlled && controlled.hasBall) {
      if (doShot(game, controlled, charge, input.mouseX, input.mouseY)) {
        sound.kick(charge);
      }
    }
  }
  if (input.tacklePressed && controlled) {
    if (doTackle(game, controlled)) sound.tackle();
  }

  updateControlled(game, input, dt);
  updateAi(game, dt);
  stepBall(game, dt);
  separatePlayers(game);
  updateTimers(game, dt);

  // Possession changed to our side while the ball is loose: take control of
  // the teammate nearest the ball so the player is never stranded.
  const carrier = carrierOf(game);
  if (carrier && carrier.team === 'ember' && game.controlled !== carrier && !game.ball.free) {
    // Control already follows the receiver on a completed pass; this covers
    // tackles and interceptions.
    if (game.controlled && !game.controlled.hasBall) switchControlToNearestBall(game);
  }
  if (game.phase === 'play' && game.score.ember + game.score.tide > 0 && game.banner && game.banner.kind === 'goal' && game.bannerTimer <= 0) {
    game.banner = null;
  }
}

// ---- deterministic screenshot scenes (?shot=start|play|goal|end&seed=1) ----

function applyShotScene(game, scene) {
  if (!scene) return;
  if (scene === 'start') {
    // Kickoff with the title overlay: the cover shot.
    game.phase = 'title';
    resetKickoff(game, 'ember');
    return;
  }
  if (scene === 'play') {
    startMatch(game);
    game.clock = 84; // 1:24
    game.banner = null;
    game.bannerTimer = 0;
    // Mid-match action: the ball rolling toward Tide's goal, an Ember
    // midfielder sprinting onto it, a Tide defender pressing.
    const ember = game.players.find((p) => p.team === 'ember' && p.index === 4);
    const tide = game.players.find((p) => p.team === 'tide' && p.index === 2);
    game.ball.free = true;
    game.ball.x = 700;
    game.ball.y = 300;
    game.ball.vx = 360;
    game.ball.vy = 0;
    game.ball.lastTouch = 'ember';
    if (ember) {
      ember.x = 620; ember.y = 320;
      ember.face = 0;
      ember.sprinting = true;
      ember.stamina = 62;
      ember.vx = 240; ember.vy = 0;
      game.controlled = ember;
    }
    if (tide) { tide.x = 900; tide.y = 500; tide.face = Math.PI; }
    return;
  }
  if (scene === 'goal') {
    startMatch(game);
    game.clock = 47; // 0:47
    game.score.ember = 1;
    game.stats.shots.ember = 4;
    game.stats.shots.tide = 2;
    game.stats.passesDone.ember = 9;
    game.stats.passesDone.tide = 6;
    game.stats.possession.ember = 26;
    game.stats.possession.tide = 21;
    // Goal celebration: banner, confetti, crowd wave, ball in the net.
    goalCelebration(game);
    game.ball.x = 1252;
    game.ball.y = 420;
    game.ball.z = 0;
    game.ball.vx = 0; game.ball.vy = 0;
    return;
  }
  if (scene === 'end') {
    startMatch(game);
    game.score.ember = 2;
    game.score.tide = 1;
    game.stats.shots.ember = 9;
    game.stats.shots.tide = 7;
    game.stats.passesDone.ember = 21;
    game.stats.passesDone.tide = 17;
    game.stats.possession.ember = 68;
    game.stats.possession.tide = 52;
    endMatch(game);
  }
}

function goalCelebration(game) {
  // awardGoal increments the score, so set the staged score after calling it.
  awardGoal(game, 'ember');
  game.score.ember = 1;
  game.restartTimer = 2.6;
  game.bannerTimer = 2.4;
}

// ---- headless self-test (?selftest=1) ----

function runSelfTest() {
  const results = [];
  const check = (name, ok) => results.push({ name, ok: !!ok });
  const fakeInput = {
    up: false, down: false, left: false, right: false, sprint: false,
    mouseX: 640, mouseY: 400, mouseDown: false,
    passPressed: false, shotPressed: false, shotReleased: false,
    tacklePressed: false, clickPass: null, clickPoint: null,
    formationKey: null, pausePressed: false, mutePressed: false,
    enterPressed: false, shotHeld: false, keys: {},
  };
  const silent = { muted: true, click() {}, pass() {}, kick() {}, whistle() {}, cheer() {}, tackle() {} };
  const step = (g, n, dt) => { for (let i = 0; i < n; i++) tick(g, fakeInput, silent, dt || 1 / 60, i * 16); };

  // 1. Kickoff: a carrier exists and the ball is on the centre spot.
  const g1 = createGame(7);
  startMatch(g1);
  check('kickoff', !!carrierOf(g1) && g1.ball.x === 640 && g1.ball.y === 420);

  // 2. Pass completes: the ball reaches a teammate.
  const passer = carrierOf(g1);
  const before = passer;
  doPass(g1, passer);
  let received = false;
  for (let i = 0; i < 240; i++) {
    stepBall(g1, 1 / 60);
    const c = carrierOf(g1);
    if (c && c.team === 'ember' && c !== before) { received = true; break; }
  }
  check('pass completes', received);

  // 3. Charged shot: fast, rising ball.
  const g3 = createGame(7);
  startMatch(g3);
  const shooter = carrierOf(g3);
  doShot(g3, shooter, 0.9);
  check('charged shot', Math.hypot(g3.ball.vx, g3.ball.vy) > 900 && g3.ball.vz > 0);

  // 4. Goal detection: a fast shot into the top corner scores.
  const g4 = createGame(7);
  startMatch(g4);
  g4.ball.free = true;
  g4.ball.x = 1200; g4.ball.y = 362; g4.ball.z = 0;
  g4.ball.vx = 800; g4.ball.vy = 0; g4.ball.vz = 0;
  g4.ball.shot = true;
  g4.ball.lastTouch = 'ember';
  for (let i = 0; i < 60 && g4.phase !== 'celebrate'; i++) stepBall(g4, 1 / 60);
  check('goal detection', g4.score.ember === 1 && g4.phase === 'celebrate');

  // 5. Throw-in: a ball over the touchline restarts to the other team.
  const g5 = createGame(7);
  startMatch(g5);
  g5.ball.free = true;
  g5.ball.x = 640; g5.ball.y = 150; g5.ball.z = 0;
  g5.ball.vx = 0; g5.ball.vy = -400; g5.ball.vz = 0;
  g5.ball.lastTouch = 'ember';
  for (let i = 0; i < 60 && g5.phase !== 'throwin'; i++) stepBall(g5, 1 / 60);
  check('throw-in', g5.phase === 'throwin' && g5.deadBall && g5.deadBall.kind === 'throwin' && g5.deadBall.team === 'tide');

  // 6. Clock expiry ends the match.
  const g6 = createGame(7);
  startMatch(g6);
  g6.clock = 0.05;
  updateClockAndStats(g6, 0.1);
  check('clock expiry to full-time', g6.phase === 'fulltime' && g6.clock === 0);

  // 7. Restart: a new match resets score and clock.
  startMatch(g6);
  check('restart', g6.phase === 'play' && g6.score.ember === 0 && g6.score.tide === 0 && g6.clock === MATCH_SECONDS);

  // 8. Stamina drains while sprinting and regenerates at rest.
  const g8 = createGame(7);
  startMatch(g8);
  const sprinter = g8.controlled;
  sprinter.sprinting = true;
  const s0 = sprinter.stamina;
  updateTimers(g8, 1);
  const drained = sprinter.stamina < s0;
  sprinter.sprinting = false;
  sprinter.vx = 0; sprinter.vy = 0;
  const s1 = sprinter.stamina;
  updateTimers(g8, 1);
  check('stamina drain/regen', drained && sprinter.stamina > s1);

  // 9. Formation switch moves the home slots.
  const g9 = createGame(7);
  const homeBefore = g9.players.find((p) => p.team === 'ember' && p.index === 1).homeX;
  const switched = setFormation(g9, 'attacking');
  const homeAfter = g9.players.find((p) => p.team === 'ember' && p.index === 1).homeX;
  check('formation switch', switched && g9.formation === 'attacking' && homeAfter !== homeBefore);

  // 10. Pause freezes the clock.
  const g10 = createGame(7);
  startMatch(g10);
  g10.paused = true;
  const c0 = g10.clock;
  step(g10, 30);
  check('pause', g10.clock === c0);

  const passed = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok).map((r) => r.name);
  document.title = 'SELFTEST ' + passed + '/' + results.length + (failed.length ? ' FAIL: ' + failed.join(', ') : ' PASS');
  const div = document.getElementById('selftest');
  if (div) div.textContent = document.title;
  console.log(document.title);
}
