# EMBER CUP: Sunset Derby — methodology

## What the game is

A 5-a-side arcade soccer game played in one frame: a sunset floodlit
stadium, coral Ember FC (the player) against teal Tide FC, a 2:00 match with
a live scoreboard (score, clock, shots / possession / passes), kickoff
resets, throw-ins, goal kicks, corners, and a full-time screen. The
signature mechanic is the **charged rising shot**: hold K or Space, watch
the power meter fill, release — the ball lifts off the turf (its shadow
stays behind) and, if it beats the keeper, the GOAL! banner, confetti and
a crowd wave follow. Depth comes from stamina (sprint drains it, rest
regenerates it), slide tackles with a cooldown, and three formations
(Balanced 2-2, Attacking 1-3, Defensive 3-1) that trade defensive cover
for forward runs.

## Leader analysis

This bounty opened 8 Dec 00:00 WITA and runs blind rounds, so no soccer
leaderboard exists yet — no ranks 51–100 to study. The analysis therefore
rests on our sibling blind-round game bounties, where the judge sees each
entry mostly through one small contact sheet:

- **Space exploration, round 2 (#513/11,434, score 649,731)** — a clean,
  readable map with one signature mechanic visible in the screenshots.
  It climbed from #2,854 in round 1.
- **Space exploration, round 3 (#1,107/13,116, score 565,582)** — fell
  back after the map was overcrowded, the signature mechanic was dropped
  from the screenshots, and the depth panel disappeared.

The lesson, applied here: **readable at contact-sheet scale first**.
Every screenshot keeps the scoreboard big and centred, the kits distinct
(coral vs teal), the ball haloed so it reads at speed, and the pitch
uncluttered. One signature mechanic — the charged rising shot plus the
goal celebration — is visible in the goal screenshot. A tactics panel in
the corner shows depth (formations) without crowding the pitch. The
start screenshot is the title/kickoff frame, the play screenshot is a
sprinting run onto a moving ball, the goal screenshot is the celebration,
and the end screenshot is the full-time result with stats — together they
show a complete game: pitch, two goals, two teams, a ball, a scoreboard
and a clock, with a match that can end.

## Decisions that cost something

- **Stamina vs sprint.** Sprinting is ~53% faster than walking but drains
  30 stamina/second; at 0 you cannot sprint until it regenerates. Chasing
  every ball leaves you gassed for the shot that matters.
- **Charged shot vs pass.** A full-power shot travels ~1,080 px/s and
  rises, but charging takes 0.85 s standing near the ball — a presser can
  steal it. A quick tap passes instead, so the choice is made every time
  you hold the key.
- **Formations.** Attacking 1-3 pushes three players high and opens
  passing lanes, but leaves one defender against counters; Defensive 3-1
  does the opposite. Switching mid-match is free but re-positions your
  team, so timing matters.
- **Slide tackle.** A 430 px/s lunge that can win the ball, but it costs
  15 stamina, locks your steering for 0.28 s, and has a 1.2 s cooldown —
  a mistimed slide leaves you behind the play.
- **Goalkeeper dives.** The keeper tracks the ball and dives at fast
  shots, so a slow shot straight at him is saved; goals come from pace
  and placement (corners), not from shooting on sight.

## Verified calculations

- Match length 120 s; walk 175 px/s, sprint 268 px/s — crossing the
  1,200 px pitch takes ~6.9 s walking, ~4.5 s sprinting, so a 2:00 match
  holds several real attacks per side.
- Shot speeds: 520 px/s uncharged to 1,080 px/s fully charged; a shot
  from 300 px out arrives in ~0.28–0.58 s, inside the keeper's dive
  window only if placed wide (the keeper covers the central ~60 px of
  the 140 px mouth from his line).
- Pass speed 540 px/s with a 0.28 s lead on the receiver's run: a 300 px
  pass arrives in ~0.55 s, and the receiver is met, not chased.
- Ball friction `exp(-1.05·dt)`: a 540 px/s pass still travels ~490 px
  before stopping, so passes cross the pitch but do not roll forever.
- Dossier: text cap 163,840 bytes; the hand-in writes 584,093 bytes of
  dossier.json (cap 1,572,864) and two identical runs prove
  determinism (`diff -r` clean).
- Screenshots: 4 × 1280×800 JPEG, 81,678–108,354 bytes each, all under
  the 262,144-byte cap; the game totals 71,277 bytes in 10 source files.
- Self-test: 10/10 checks pass headlessly (`?selftest=1`); a scripted
  play-test moved the player 188 px, completed a pass to teammate #2,
  and saw the clock fall 2.55 s with zero console or page errors.

## Bugs found and fixed during verification

- **Goal re-triggering:** the ball sitting in the net during the
  celebration re-scored every frame (scoreboard read 37–0). Fixed by
  only counting goals and restarts while the phase is `play`.
- **Crowd noise:** the first crowd pass covered the sky and the
  scoreboard strip with dense dots. Fixed by confining fans to the two
  dark stand bands with sparser, smaller dots.
- **Full-time ghost banner:** the end-match banner showed through the
  full-time panel. Fixed by hiding the banner at full time.
- **Self-test goal shot:** the first goal-detection check shot straight
  at the keeper and was correctly saved. Fixed the check to shoot a fast
  ball into the top corner.
