---
title: "0015: Each ride moves declared features of its track and has its own bumps"
tags: [domain, physics, architecture]
code: [src/data/tracks.ts, src/sim/ride.ts, src/sim/terrain.ts, src/ui/app.ts, src/ui/race-screen.ts, src/ui/computer-cars.ts, e2e/helpers.ts]
status: accepted
date: 2026-12-24
---

**Context:** R13 of the [pitch](../pitch.md): every ride a little different, shape and length stay,
computer cars on the same ride, and the ladder holds on every ride (C12, C13).

**Decision:**
- **Features are declared:** `Track.features` lists points that move together, by one random amount up
  to `up_m` up or down and `along_m` left or right. Required, `[]` for none. All other points stay.
- **`rideTrack(track, seed)`** (`src/sim/ride.ts`) returns the track with moved points and the seed for
  its bumps. The rest of the sim just gets another track.
- Two random numbers per feature, always, in the order of the list: a new range on one leaves the
  others alone. Extended by [0016](0016-canyon-gaps-and-falls.md): `gaps` move with their points; by [0017](0017-cliffs-moon-and-rolled-back.md): features of cliffs and moon. Reordering the list changes every ride. Their stream starts at another number than the
  bumps', else the first feature moves in step with the first bumps.
- **Seed 0 is the declared track**, for tests and the picker. Play draws it once in 4 billion rides.
- **The seed is drawn in `src/ui/app.ts`** when a card is picked. Not saved, not shown to the player;
  `#stage[data-seed]` has it during a race. Pause, resize and turning keep it.
- **One ride for all:** `RaceScreen.start` calls `rideTrack` once, for the race, the drawn ground, the
  effects and the computer cars.
- **Forecast per ride:** the unseen computer cars start anew with every race. Supersedes "Kept per
  track until the page closes" in [0011](0011-tracks-and-computer-cars.md).
- **Records** stay per track, over all rides.
- **e2e** pins `Math.random` to 0 in `open()`, so it races the declared tracks; no hook in `src/`.

**Left undeclared or small on meadow,** from sweeps with the bot:

| what | why |
|---|---|
| first bump (16) | C3 is tuned on it |
| ditch (113, 116) | moved by 0.15 m, the tier-1 car missed 1 ride of 40 |
| ramp (98): 0.1 m | at 0.2 m the same |
| hills and rollers: up and down only | 3 m sideways took a tier-2 car from 93 to 82 finishes in 100 |

**Consequences:** reference builds and computer cars finish every ride tested; a faster car driven
with the gas always held may crash on some. A new track must pass `tests/ride.test.ts`
and the two `tests/ride-*sweep.test.ts`. → [architecture](../architecture.md).

**Alternatives:**
| option | why not |
|---|---|
| free noise on all points | hits the few places the ladder depends on; no way to keep a ramp a ramp |
| a seed per day | the same ride all day, and needs the date |
| a "same ride again" button | one more button for kids; wait until someone asks |
