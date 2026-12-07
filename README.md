# EMBER CUP: Sunset Derby

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600/17T-ProGimank/makefun-best-soccer-game-20261207/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600/17T-ProGimank/makefun-best-soccer-game-20261207/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

Built with [make.fun](https://make.fun/r/m4psg5rh) — referral code m4psg5rh

A 5-a-side arcade soccer game under a sunset sky. Coral-orange **Ember FC**
(you) take on teal **Tide FC** in a 2:00 match on a floodlit pitch: pass,
sprint, slide-tackle, and charge a rising shot — then watch the crowd wave
and the confetti fly when the ball crosses the line.

## The game

- **Full pitch in one frame** — both goals, centre circle, boxes, penalty
  spots and corner arcs, with animated dot-fan stands top and bottom,
  floodlight glow and a setting sun.
- **5v5** — goalkeeper + 4 outfielders per side. You drive one highlighted
  outfielder (ring + arrow); control auto-switches to the teammate nearest
  the ball when possession changes.
- **Teammate AI** makes runs into space and offers passing lanes; opponent
  AI presses the carrier, marks, intercepts and shoots; goalkeepers hold
  their line and dive at shots.
- **Match structure** — 2:00 clock, scoreboard with shots / possession /
  passes, kickoff resets after every goal, throw-ins, goal kicks and
  corners, and a full-time screen with the result (WIN / DRAW / LOSE),
  final score, match stats and Play Again.
- **Sound** — synthesized WebAudio whistle, kick thump, crowd cheer swell
  and UI clicks. No audio files.
- **Deterministic** — `?seed=N` fixes the RNG. `?shot=start|play|goal|end`
  stages four scenes for screenshots; `?selftest=1` runs headless checks
  and reports pass/fail in the page title.

## Controls

| Input | Action |
|---|---|
| WASD / arrows | Move |
| Shift | Sprint (drains stamina, regenerates) |
| J or Space tap | Pass to the best teammate in your facing direction |
| Mouse click on the pitch | Pass toward that point / teammate |
| K or hold Space | Charge a rising shot (power meter), aim with movement or mouse |
| L or X | Slide tackle (short cooldown, stamina cost) |
| 1 / 2 / 3 | Formation: Balanced 2-2 / Attacking 1-3 / Defensive 3-1 |
| P | Pause |
| M | Mute |
| Enter | Start / restart |

## File layout

- `game/index.html` — page, canvas, HUD shell
- `game/src/config.js` — constants, palette, teams, formations, match length
- `game/src/random.js` — seeded RNG and helpers
- `game/src/world.js` — teams, players, formations, match state, clock, stats
- `game/src/physics.js` — ball movement, friction, posts, goals, restarts, pass/shot/tackle
- `game/src/ai.js` — teammate runs, opponent pressing/marking, goalkeeper dives
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — pitch, stands, crowd, players, ball, HUD, banners, confetti
- `game/src/sound.js` — WebAudio synthesized sounds
- `game/src/main.js` — game loop, shot scenes, self-test
- `main.ts` — Node 22 hand-in program (standard library only)
- `serve.ts` — serves `game/` on http://localhost:8080
- `shots.json` — the four screenshot scenes
- `screenshots/` — four real renders of this game's own code, 1280×800 JPEG
- `vendor/makefun-game.ts` — the kit's copy, unchanged

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Verified locally

- `?selftest=1` — **10/10 PASS** (kickoff, pass completes, charged shot,
  goal detection, throw-in, clock expiry to full-time, restart, stamina
  drain/regen, formation switch, pause), no console or page errors.
- Play-test in headless Chromium — player moved 188 px on WASD, a J pass
  completed to teammate #2, the clock ticked down 2.55 s, no errors.
- `main.ts` run twice into separate output dirs — **byte-identical**
  (`diff -r` clean); `dossier.json` is **584,093 bytes** (cap 1,572,864).
- Screenshots (1280×800 JPEG, each under the 256 KiB cap): 1-start.jpg
  95,684 B; 2-play.jpg 96,288 B; 3-goal.jpg 108,354 B; 4-end.jpg 81,678 B.
- Game source: 10 files, 2,067 lines, 71,277 bytes — plain static files,
  no network requests, no external assets, system fonts only.
