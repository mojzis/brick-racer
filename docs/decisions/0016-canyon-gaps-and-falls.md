---
title: "0016: Gaps are cuts in the ground line, a fall ends the run, gravity is the track's"
tags: [domain, physics, ui]
code: [src/data/tracks.ts, src/data/computer-cars.ts, src/sim/terrain.ts, src/sim/race.ts, src/sim/run-end.ts, src/render/camera.ts, src/render/ground-line.ts, src/render/draw-ground.ts, src/render/draw-backdrop.ts, src/render/track-look.ts, src/render/effects.ts, src/ui/race-screen.ts, src/ui/tracks-screen.ts, src/style.css, playwright.config.ts]
status: accepted
date: 2026-12-24
---

**Context:** R12 of the [pitch](../pitch.md) wants a canyon with real gaps, a run that ends in them and
gravity per track. Extends [0006](0006-sim-rules.md) (run ends), [0011](0011-tracks-and-computer-cars.md)
(ladder, picker) and [0015](0015-each-ride-differs.md) (features). Extended by [0017](0017-cliffs-moon-and-rolled-back.md): the end `slope`, a track with its own gravity.

**Decision:**
- **`Track.gaps?`** lists the x of left rims: no ground from there to the next point. `points` stays one
  line in rising x, so features, drawing and bumps keep working on it. `rideTrack` moves a rim's x along
  with its point. `buildGround` marks the rim `gap: true` and puts no point between the rims; `ledgesOf`
  cuts the line.
- **Sim:** one planck `Chain` per ledge. Each side of a gap is an `Edge` down to 60 m below the lowest
  ground, with friction 0 and the tag of the start wall. So it is no ground: no head hit, no landing, no
  grip to climb out.
- **End `fall`:** on a track with gaps, the seat is `PHYSICS.fallDepth_m` (6 m) below the lowest ground, or the car is
  caught: an attached part has its centre between two rims and below the line from rim to rim, and the seat stays
  within `PHYSICS.stall.distance_m` (0.5 m) for `PHYSICS.caught_s` (2 s), whatever the charge or controls. Within a step:
  head, fall, finish, then the rest. A car that hits its head on the far rim ends with `head`, the most common
  end here. `coast()` plays on after `fall` as after `head`.
- **`Track.gravity_m_s2?`**, else `PHYSICS.gravity_m_s2`; read through `gravityOf` by `createRace` (player and computer
  cars) and the chips.
- **Camera floor** (`stayAtGround`): never lower than 1 m below the ground line under the seat, across a gap the
  straight line between the rims. The rim stays in sight and the car drops out of the picture.
- **Drawing:** through a gap the backdrop shows. Under its nearest layer it fades to `TrackLook.haze` in 24 plain bands, so that
  the gap reads as deep air and not as a clay column; only the canyon has a haze. No sign stands over one, no dust starts there, chips
  fall on and vanish when they hit a side. Signs slide down their post to stay below the HUD.
- **Picker:** 3 x 2 cards, 2 x 3 in a window up to 500 px wide; room for six tracks. A gap is at least 12 of 480 px
  wide on a card: true to scale it is a hair.
- `e2e/canyon.spec.ts` and `e2e/race-look.spec.ts` run in the `desktop` project only; the latter ran on both in
  [0013](0013-race-effects.md). It draws on canvases of its own at sizes of its own, and with a fourth track
  the suite took 293 of its 300 s. The tests `computer cars race:` and `computer cars off:` also run on `desktop` only: they
  check outcomes of the sim. The toggle tests still run on the phone, with touch.

**Ladder,** bot, wheels / motor / battery on the `UPGRADED` layout of `tests/cars.ts`:

| car | rides | finishes |
|---|---|---|
| t2 / t1 / t2, the reference build | 300 | 300 |
| t1 / t1 / t2, cheapest that finishes the junkyard | 300 | 2, none of the first 100 |
| t1 / t1 / t3 | 100 | 0 |
| t1 / t2 / t2 | 100 | 98 |
| t2 / t1 / t1 | 100 | 67 |
| t2 / t2 / t2, t2 / t2 / t1, t3 / t2 / t2, t3 / t3 / t3 | 100 each | 100 each |
| starter | 100 | 0 |

**Tried and dropped:**

| what | why |
|---|---|
| a feature on 198 + 204 | reference build 99 of 100 |
| the landing rim at 240.4 at 1.75 m, not 1.8 | the ladder car got through on 1 ride in 100 (ride 15), on the official Node build only; 0 on the distro build |
| bumps up to the rims at 235 and 316 | the reference build missed 1 ride in 100; points 1.4 m apart keep them off |

**Consequences:** the order of `features` decides the rides, so it is part of the numbers above. A car longer than a gap
rolls across: a legal solution. A car wedged between the rims, or held by its rear wheel with the seat past the gap, ends
with `fall` after 2 s; before that rule the starter hung about 16 s for its battery on 61 of 600 rides. One that is
already empty or broken comes to rest there and ends with `battery` or `broken` after 1 s. → [architecture](../architecture.md).

**Alternatives:**
| option | why not |
|---|---|
| a list of ledges instead of `points` | every reader of the line changes, and the three old tracks with it |
| a gap as a deep ditch | wheels climb it, and its floor is ground: heads, landings, coins |
| only the seat decides whether a car is caught | it hangs above the rims, or past the far one: 14 of 600 rides still hung |
| end the run at the rim | the kid doesn't see why |
| camera follows the fall | the rim, the reason for the end, leaves the picture |
