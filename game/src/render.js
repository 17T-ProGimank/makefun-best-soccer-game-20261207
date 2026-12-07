// Rendering for EMBER CUP. One clear job: draw everything — sunset stands and
// crowd, the marked pitch, goals, players, the ball, the HUD, banners and
// confetti — onto the canvas. It never changes game state.
import {
  VIEW_W, VIEW_H, PITCH, PITCH_CX, PITCH_CY, GOAL_TOP, GOAL_BOT, GOAL_DEPTH,
  TEAMS, FORMATIONS, PALETTE, PLAYER_R, BALL_R, MATCH_SECONDS,
} from './config.js';
import { clamp, fmtClock } from './random.js';

export function drawGame(ctx, game, input, now) {
  drawSkyAndStands(ctx, game, now);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, game, now);
  drawBall(ctx, game);
  drawConfetti(ctx, game);
  drawHud(ctx, game);
  drawTacticsPanel(ctx, game);
  drawChargeMeter(ctx, game, input);
  drawBanner(ctx, game);
  drawOverlays(ctx, game, input);
}

function drawSkyAndStands(ctx, game, now) {
  // Sunset sky behind the top stand.
  const sky = ctx.createLinearGradient(0, 0, 0, PITCH.y);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, PITCH.y);
  // Low sun with a warm glow.
  const sunX = VIEW_W * 0.78;
  const sunY = 62;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  glow.addColorStop(0, 'rgba(255,214,120,0.95)');
  glow.addColorStop(0.35, 'rgba(255,150,80,0.45)');
  glow.addColorStop(1, 'rgba(255,150,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
  ctx.fill();
  // Floodlight masts.
  drawFloodlight(ctx, 70, 26);
  drawFloodlight(ctx, VIEW_W - 70, 26);
  // Stands: dark bands top and bottom, crowd dots inside them.
  ctx.fillStyle = PALETTE.standTop;
  ctx.fillRect(0, 96, VIEW_W, PITCH.y - 96);
  ctx.fillStyle = PALETTE.standBottom;
  ctx.fillRect(0, PITCH.y + PITCH.h, VIEW_W, VIEW_H - (PITCH.y + PITCH.h));
  drawCrowd(ctx, game, now);
  // Hoardings along the touchlines.
  ctx.fillStyle = '#1d2b53';
  ctx.fillRect(0, PITCH.y - 8, VIEW_W, 8);
  ctx.fillRect(0, PITCH.y + PITCH.h, VIEW_W, 8);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('E M B E R   C U P   •   S U N S E T   D E R B Y', VIEW_W / 2, PITCH.y + PITCH.h + 15);
}

function drawFloodlight(ctx, x, y) {
  ctx.strokeStyle = '#c9c9d4';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y + 14);
  ctx.lineTo(x, y + 66);
  ctx.stroke();
  ctx.fillStyle = '#e8e8f0';
  ctx.fillRect(x - 22, y - 6, 44, 14);
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 90);
  glow.addColorStop(0, 'rgba(255,255,220,0.5)');
  glow.addColorStop(1, 'rgba(255,255,220,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 90, 0, Math.PI * 2);
  ctx.fill();
}

function drawCrowd(ctx, game, now) {
  const wave = game.crowdWave > 0;
  for (const fan of game.crowd) {
    let y = fan.y;
    let r = fan.size;
    // Idle sway; on a goal a wave rolls across the stands left to right.
    const sway = Math.sin(now / 700 + fan.phase) * 1.1;
    if (wave) {
      const front = ((3.2 - game.crowdWave) * 620) % (VIEW_W + 240) - 120;
      const d = Math.abs(fan.x - front);
      if (d < 90) {
        const lift = (1 - d / 90) * 9;
        y -= lift;
        r += lift * 0.12;
      }
    }
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, y + sway * 0.4, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
    ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CX, PITCH.y);
  ctx.lineTo(PITCH_CX, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Boxes, six-yard boxes and penalty spots, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const x0 = left ? PITCH.x : PITCH.x + PITCH.w;
    const s = left ? 1 : -1;
    ctx.strokeRect(left ? PITCH.x : PITCH.x + PITCH.w - 168, PITCH_CY - 132, 168, 264);
    ctx.strokeRect(left ? PITCH.x : PITCH.x + PITCH.w - 66, PITCH_CY - 84, 66, 168);
    ctx.beginPath();
    ctx.arc(PITCH.x + (left ? 118 : PITCH.w - 118), PITCH_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(PITCH.x + (left ? 118 : PITCH.w - 118), PITCH_CY, 62, left ? -0.93 : Math.PI - 0.93, left ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    // Corner arcs (quarter circles, inside the pitch).
    const cornerArc = (cx, cy, a0, a1) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, a0, a1);
      ctx.stroke();
    };
    cornerArc(PITCH.x, PITCH.y, 0, Math.PI / 2);
    cornerArc(PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2, 0);
    cornerArc(PITCH.x + PITCH.w, PITCH.y, Math.PI / 2, Math.PI);
    cornerArc(PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI, Math.PI * 1.5);
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const left = side === 0;
    const gx = left ? PITCH.x : PITCH.x + PITCH.w;
    const ox = left ? gx - GOAL_DEPTH : gx;
    // Net: faint grid inside the goal frame.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(ox, GOAL_TOP, GOAL_DEPTH, GOAL_BOT - GOAL_TOP);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let y = GOAL_TOP + 14; y < GOAL_BOT; y += 14) {
      ctx.beginPath(); ctx.moveTo(ox, y); ctx.lineTo(ox + GOAL_DEPTH, y); ctx.stroke();
    }
    for (let x = ox + 8; x < ox + GOAL_DEPTH; x += 8) {
      ctx.beginPath(); ctx.moveTo(x, GOAL_TOP); ctx.lineTo(x, GOAL_BOT); ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ox, GOAL_TOP); ctx.lineTo(ox, GOAL_BOT);
    ctx.moveTo(gx, GOAL_TOP); ctx.lineTo(gx, GOAL_BOT);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(gx, GOAL_TOP, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(gx, GOAL_BOT, 5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPlayers(ctx, game, now) {
  for (const p of game.players) {
    const team = TEAMS[p.team];
    const isControlled = p === game.controlled;
    // Stamina bar above every player (thin, unobtrusive).
    const barW = 30;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(p.x - barW / 2, p.y - PLAYER_R - 12, barW, 4);
    ctx.fillStyle = p.stamina > 30 ? '#7ee787' : '#ff9e7d';
    ctx.fillRect(p.x - barW / 2, p.y - PLAYER_R - 12, barW * (p.stamina / 100), 4);
    // Control ring + arrow for the player you drive.
    if (isControlled) {
      const pulse = 3 + Math.sin(now / 180) * 1.5;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 6 + pulse * 0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER_R - 22);
      ctx.lineTo(p.x - 7, p.y - PLAYER_R - 32);
      ctx.lineTo(p.x + 7, p.y - PLAYER_R - 32);
      ctx.closePath();
      ctx.fill();
    }
    // Body: kit circle with a darker base and a facing tick.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER_R - 3, PLAYER_R * 0.9, PLAYER_R * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R - 1, 0, Math.PI * 2);
    ctx.stroke();
    // Slide tackle: stretch the player along the slide.
    if (p.slideTimer > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.06, p.y - p.vy * 0.06);
      ctx.stroke();
    }
    // Shirt number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    ctx.textBaseline = 'alphabetic';
    if (isControlled) {
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('YOU', p.x, p.y - PLAYER_R - 38);
    }
  }
}

function drawBall(ctx, game) {
  const b = game.ball;
  // The shadow stays on the turf; the ball lifts away from it as it rises.
  const lift = b.z * 0.9;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 4, BALL_R * (1 - Math.min(0.4, b.z / 200)), BALL_R * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = b.y - lift;
  // A soft halo so the ball reads at speed and at contact-sheet size.
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.arc(b.x, by, BALL_R + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(b.x, by, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(b.x, by, BALL_R, 0, Math.PI * 2);
  ctx.stroke();
  // Pentagon patches so the ball reads at speed.
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(b.x, by, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x - 5, by - 3, 1.8, 0, Math.PI * 2);
  ctx.arc(b.x + 5, by - 3, 1.8, 0, Math.PI * 2);
  ctx.arc(b.x, by + 6, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawConfetti(ctx, game) {
  for (const c of game.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.spin);
    ctx.fillStyle = c.color;
    ctx.globalAlpha = clamp(c.life, 0, 1);
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, game) {
  // Scoreboard: big, centred, readable at contact-sheet size.
  const w = 460;
  const x = (VIEW_W - w) / 2;
  const y = 8;
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, x, y, w, 52, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.6)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, 52, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff8a6b';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('EMBER FC', x + 78, y + 20);
  ctx.fillStyle = '#5eead4';
  ctx.fillText('TIDE FC', x + w - 78, y + 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(game.score.ember + '  –  ' + game.score.tide, x + w / 2, y + 21);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText(fmtClock(game.clock), x + w / 2, y + 43);
  ctx.textBaseline = 'alphabetic';
  // Stats strip under the scoreboard.
  const possTotal = Math.max(1, game.stats.possession.ember + game.stats.possession.tide);
  const possPct = Math.round((game.stats.possession.ember / possTotal) * 100);
  const strip = 'Shots ' + game.stats.shots.ember + '–' + game.stats.shots.tide
    + '   •   Possession ' + possPct + '%–' + (100 - possPct) + '%'
    + '   •   Passes ' + game.stats.passesDone.ember + '–' + game.stats.passesDone.tide;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(strip, VIEW_W / 2, y + 76);
  // Controls hint, bottom-left over the stand.
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('WASD move · Shift sprint · J / Space tap pass · K / hold Space shoot · L slide · 1/2/3 formation · P pause · M mute', 14, VIEW_H - 12);
  // Mute state, top-right, on a dark pill so it reads over the floodlight glow.
  ctx.textAlign = 'right';
  ctx.font = '12px system-ui, sans-serif';
  const muteLabel = game.muted ? 'MUTED (M)' : 'SOUND ON (M)';
  const mw = ctx.measureText(muteLabel).width + 16;
  ctx.fillStyle = 'rgba(16,10,32,0.72)';
  roundRect(ctx, VIEW_W - 14 - mw, 10, mw, 22, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(muteLabel, VIEW_W - 22, 25);
  ctx.textAlign = 'center';
}

function drawTacticsPanel(ctx, game) {
  const x = 14;
  const y = PITCH.y + 14;
  ctx.fillStyle = 'rgba(16,10,32,0.72)';
  roundRect(ctx, x, y, 168, 92, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TACTICS — EMBER FC', x + 10, y + 18);
  ctx.font = '12px system-ui, sans-serif';
  FORMATIONS_ORDER.forEach((key, i) => {
    const active = game.formation === key;
    ctx.fillStyle = active ? PALETTE.accent : 'rgba(255,255,255,0.8)';
    ctx.fillText((i + 1) + '  ' + FORMATIONS[key].label + (active ? '  ◀' : ''), x + 10, y + 40 + i * 18);
  });
}

const FORMATIONS_ORDER = ['balanced', 'attacking', 'defensive'];

function drawChargeMeter(ctx, game, input) {
  if (!game.charging) return;
  const p = game.controlled;
  if (!p) return;
  const w = 150;
  const x = p.x - w / 2;
  const y = p.y - PLAYER_R - 52;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, 14, 6);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7ee787');
  grad.addColorStop(0.6, '#ffd166');
  grad.addColorStop(1, '#ff5a3c');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, Math.max(4, w * game.shotCharge), 10, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHOT POWER', p.x, y - 6);
}

function drawBanner(ctx, game) {
  if (!game.banner || game.bannerTimer <= 0) return;
  // At full time the overlay panel shows the result; the banner would ghost
  // through it, so it stays hidden.
  if (game.banner.kind === 'fulltime') return;
  const alpha = clamp(game.bannerTimer, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const kind = game.banner.kind;
  const big = kind === 'goal' ? 92 : 64;
  ctx.font = 'bold ' + big + 'px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  const cy = kind === 'fulltime' ? VIEW_H / 2 - 40 : PITCH_CY - 30;
  ctx.strokeText(game.banner.text, VIEW_W / 2, cy);
  ctx.fillStyle = kind === 'goal' ? '#ffd166' : '#ffffff';
  ctx.fillText(game.banner.text, VIEW_W / 2, cy);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(game.banner.sub, VIEW_W / 2, cy + big / 2 + 22);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

function drawOverlays(ctx, game, input) {
  if (game.phase === 'title') {
    ctx.fillStyle = 'rgba(12,6,28,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 74px system-ui, sans-serif';
    ctx.fillText('EMBER CUP', VIEW_W / 2, 300);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('Sunset Derby — Ember FC vs Tide FC', VIEW_W / 2, 352);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText('5-a-side arcade soccer under the floodlights. First to the final whistle wins.', VIEW_W / 2, 392);
    ctx.fillText('WASD / arrows to move · J pass · K or hold Space to charge a rising shot · L slide tackle', VIEW_W / 2, 424);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to kick off — 2:00 on the clock', VIEW_W / 2, 478);
    return;
  }
  if (game.paused && game.phase === 'play') {
    ctx.fillStyle = 'rgba(12,6,28,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P to resume', VIEW_W / 2, VIEW_H / 2 + 32);
    return;
  }
  if (game.phase === 'fulltime') {
    ctx.fillStyle = 'rgba(12,6,28,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const cx = VIEW_W / 2;
    const cy = VIEW_H / 2;
    ctx.fillStyle = 'rgba(16,10,32,0.92)';
    roundRect(ctx, cx - 300, cy - 190, 600, 380, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.7)';
    ctx.lineWidth = 2;
    roundRect(ctx, cx - 300, cy - 190, 600, 380, 16);
    ctx.stroke();
    ctx.textAlign = 'center';
    const e = game.score.ember;
    const t = game.score.tide;
    const result = e > t ? 'YOU WIN!' : e < t ? 'YOU LOSE' : 'DRAW';
    ctx.fillStyle = e > t ? '#7ee787' : e < t ? '#ff8a6b' : '#ffd166';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText('FULL TIME — ' + result, cx, cy - 128);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('EMBER FC  ' + e + ' – ' + t + '  TIDE FC', cx, cy - 66);
    const possTotal = Math.max(1, game.stats.possession.ember + game.stats.possession.tide);
    const possPct = Math.round((game.stats.possession.ember / possTotal) * 100);
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText('Shots  ' + game.stats.shots.ember + ' – ' + game.stats.shots.tide, cx, cy - 8);
    ctx.fillText('Passes completed  ' + game.stats.passesDone.ember + ' – ' + game.stats.passesDone.tide, cx, cy + 24);
    ctx.fillText('Possession  ' + possPct + '% – ' + (100 - possPct) + '%', cx, cy + 56);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to play again', cx, cy + 118);
    return;
  }
  if (game.message && game.messageTimer > 0) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fillText(game.message, VIEW_W / 2, PITCH.y + PITCH.h + 34);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
