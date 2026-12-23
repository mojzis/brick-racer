---
title: "Pitch: Brick Racer v2, harder tracks and a bigger garage"
tags: [domain, ui]
code: []
appetite: medium, about 7 phases
roles: [artist]
---

**Problem.** v1 plays well, but once a car gets through the three tracks there is nothing new
to build for. Money comes fast, so the shop empties quickly. The garage is too small for big
machines, the shop shows pictures a kid can't tell apart, the tab has no icon, and the art is still the
flat first draft.

**Appetite.** Medium: about 7 build phases. Done when a car that finishes tracks 1 to 3 has
to be rebuilt for at least one new track, and a kid can tell shop parts apart without help.
Cut scope before stretching time. v1 requirements R1 to R11 and cases C1 to C8 are in
[pitches/v1.md](pitches/v1.md) and still hold unless a requirement here changes them.

**Loop** stays the v1 loop. New: the build has to fit the track.

```mermaid
flowchart LR
  G[Garage: bigger grid, zoom] --> T[Pick track: 6, each wants another car]
  T --> R[Race: this ride's variant of the track]
  R --> S[Results: slower coins]
  S --> P[Shop: parts with names and stats]
  P --> G
```

## Requirements

- **R12 Three new tracks.** Tracks 4 to 6 each test a different strength, so no one cheap
  build is best everywhere:

  | # | track | what it tests | fails |
  |---|---|---|---|
  | 4 | canyon | speed and level landings: real gaps with no floor (2 to 6 m), take-off ramps | slow, heavy climbers fall in |
  | 5 | cliffs | grip and climbing: long slopes up to about 35°, steep drops | small wheels spin, tall cars tip back |
  | 6 | moon | air control and endurance: low gravity (about a third), long craters, about 500 m | small batteries run dry, cars without a wing or rocket tumble |

  They unlock in order after junkyard, by the v1 rule (finish the one before). Each has its
  own ground and sky colours, and three computer-car builds (R11). Gravity becomes a
  per-track value; a fall into a gap ends the run (head hits the ground, or a new end
  below the track).
- **R13 Each ride differs a little.** Every ride gets a fresh seed. It changes the bumps
  and moves marked features of the track (a ramp's height, a gap's width, a hill's top) within
  small ranges the track declares. The shape and the length stay. Computer cars race the
  same ride. Same blueprint, inputs and seed still give an identical `RunResult` (C4).
  Variants stay fair: a track's reference build finishes every variant, the starter car
  finishes no variant of meadow.
- **R14 Bigger garage with zoom.** The grid grows to 24 × 12 cells (from 12 × 8). The garage
  opens fitted to the car and can zoom out to show the whole grid and in to today's cell size;
  pinch and two buttons on a phone, wheel and the same buttons on a computer. Zoomed in, the
  grid pans by dragging empty grid. Dragging from the tray and moving placed parts work at
  every zoom. The race camera zooms out to fit a big car. A saved v1 car loads unchanged,
  standing at the bottom middle of the bigger grid.
- **R15 Slower coins.** About twice as many runs as today to reach each step of the v1 and
  v2 ladder (tier-1 upgrade, each track unlock), within ±25 %. All rates stay in
  `src/data/economy.ts`. Replaying a finished track pays less than finishing it the first
  time, so farming meadow is not the fastest way up.
- **R16 Shop captions.** Each shop card shows the part's name. The selected card (first tap)
  also shows what the part does: its stats as icon bars (speed, power, grip, battery, weight,
  as fits the kind) next to the bars of the best part of that kind you own, and one short
  line ("Faster, but empties the battery sooner"). Buying still takes two taps. Names come
  from `src/ui/names.ts`, which stops being aria-only.
- **R17 Favicon.** An SVG favicon of a studded brick in the game's colours, plus a 180 px
  PNG touch icon, both under the `/brick-racer/` base path. Replaces the `data:,` link.

- **R18 Looks.** The game follows [art-direction.md](art-direction.md): shaded bricks and
  parts, parallax backdrops with a landmark per track (all six), one icon style, springy
  buttons, and the juice listed there (dust, breaking chips, landing puff, finish confetti,
  coins counting up, snap bounce). Within its frame and particle budget, and calm under
  `prefers-reduced-motion`. New screens and tracks from R12 to R17 are drawn this way from the
  start, not restyled later.

## Reference cases

These become QA oracles (`proposed` in [QA.md](../QA.md)). "Variants" means a sweep of 20
seeds per track. "Ladder car" is the cheapest reference build that finishes junkyard.

| id | case | expect |
|---|---|---|
| C9 | ladder car on tracks 4 to 6, all variants | fails at least two of the three new tracks on every seed |
| C10 | each new track's reference build, all its variants | finishes every one |
| C11 | each new track's reference build on the other two new tracks | fails at least one of them on most seeds |
| C12 | starter car on meadow, all variants | finishes none; reaches ≥ 30 % on every one (C1 per seed) |
| C13 | same blueprint, inputs and seed, twice, on every track | identical `RunResult` (C4 for all tracks) |
| C14 | scripted kid: plays the hardest open track, buys the next ladder part as soon as it can | runs to each ladder step ≈ 2× main, ±25 %; measured on main and on the branch |
| C15 | v1 save (12 × 8 grid) loaded | same parts, same car, centred at the bottom; it races as before |
| C16 | phone landscape, zoomed fully out | every cell of the grid on screen; zoomed fully in, cells at least today's size |
| C17 | shop, first tap on a card | name, stat bars, owned-best bars and the line visible; nothing bought |
| C18 | built site | favicon and touch icon return 200 under `/brick-racer/` |
| C19 | QA build, Pixel 7 emulation, race with the most effects on screen | draw ≤ 4 ms per frame on average, ≤ 150 particles |
| C20 | `prefers-reduced-motion: reduce` | no confetti, no camera dip or shake; the game still plays |

C6 changes with R15: the bound becomes "one C1 run earns less than the cheapest tier-1
motor". Update the C6 test and its QA row in the same change as the new rates.

## Rabbit holes

- Balancing by feel: tune each new track against the reference builds with C9 to C11 first,
  then tune coins against all six tracks with C14. Coins last, tracks first.
- Gaps in planck: one ground chain per ledge; don't build a general terrain system.
- Variants that change the character of a track: they only nudge declared features.
- Zoom with free scaling of everything: a few fixed zoom steps are enough; fingers need the
  closest one, the far ones are for looking and rough placing.
- Computer cars on bigger grids: keep their v1-sized builds.
- Art as a last phase: the art pass comes early, so later phases draw new things in the new
  style. Effects stay out of `src/sim/`: they are drawn, never simulated, so C4 and C13 hold.

## No-gos

Still the v1 no-gos. Also: no saved builds per track (one car in the garage, as in v1), no
level editor, no new part kinds, no procedural tracks, no sound, no captions in the race HUD
or the tray, no bitmap art or new art dependencies.
