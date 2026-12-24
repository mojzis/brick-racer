---
title: "0017: Cliffs, moon, and a run that ends when the car has rolled back"
tags: [domain, physics, ui]
code: [src/data/tracks.ts, src/data/computer-cars.ts, src/data/physics.ts, src/sim/run-end.ts, src/sim/race.ts, src/sim/tip.ts, src/render/camera.ts, src/render/track-look.ts, src/render/draw-backdrop.ts, src/render/draw-ground.ts, src/ui/race-screen.ts, src/ui/tracks-screen.ts, src/ui/results-screen.ts, src/ui/icons.ts, tests/track-sweep.ts, tests/ride-rivals-sweep.ts]
status: accepted
date: 2026-12-24
---

**Context:** R12 of the [pitch](../pitch.md) wants tracks 5 and 6, each testing another strength. Extends
[0006](0006-sim-rules.md) (run ends), [0011](0011-tracks-and-computer-cars.md) (ladder), [0014](0014-bigger-grid-and-view.md)
(race camera), [0015](0015-each-ride-differs.md) (features) and [0016](0016-canyon-gaps-and-falls.md) (gravity, layers).

**Decision:**
- **Cliffs,** 420 m: five climbs up to 36 degrees, drops up to 39. The gate is the climb of 29 m from x 172.7 to
  217.4. It mainly tests the **motor**, more than the wheels the pitch names: tier-1 motors get stuck on it.
- **Moon,** 500 m, gravity 3.3 m/s²: six craters 46 m wide. Needs a tier-3 battery and a car that stays level.
- **End `slope`:** the seat is more than `PHYSICS.rollBack_m` (20 m) behind the farthest point it reached, on every
  track, whatever is held, with no rocket burning and the seat not moving forward: a car that a rocket has turned
  round may climb on after the rocket, until it rolls back again. In one step it comes after head, fall, finish and the
  stops, before the run cap. A car that
  can't drive ends with `broken` instead, one without charge with `battery`. `coast()` does nothing after it.
- **Picture `TIPPED_BACK_ICON`,** 'Tipped over backwards', for an end of `head` with `SimResult.tippedBack`: the seat
  is over 90 degrees nose-up from where it was last upright, completed flips left out. End, coins and save stay.
- **Moon card:** `TrackLook.card_m` 16 m of height instead of 4, else its shallow craters look like shafts.
- **Distance signs** pushed down by the HUD are left out while the plate is less than 0.3 m over the ground.
- **View per track** (`TrackLook.view`): the moon shows at least 36 m; on the cliffs the view has room for the car
  leaning 0.7 rad either way. Fixed for a race, as before.
- **Moon sky** is dusk violet, not black: 3:1 to the part outlines needs a relative luminance of 0.263
  ([0013](0013-race-effects.md)); `#7d79b8` fails.
- **The long sweeps** have one test file per track, so that they run side by side.

**Ladder,** bot, wheels / motor / battery. `U` = `UPGRADED` of `tests/cars.ts`, `six` and `wing` = layouts of
`src/data/computer-cars.ts`:

| car | cliffs | moon |
|---|---|---|
| six t2 / t2 / t2, the cliffs' reference build | 300 of 300 | 0 of 40 |
| six t2 / t1 / t3 + wing t2, the moon's reference build | 0 of 20 | 299 of 300 |
| U t2 / t1 / t2, the canyon's reference build | 0 of 100 | 1 of 100, none of the first 20 |
| U t1 / t1 / t2, cheapest that finishes the junkyard | 0 of 100 | 0 of 100 |
| U t2 / t2 / t2 | 98 of 100 | 0 of 100, flips over backwards |
| U t3 / t3 / t3 | 51 of 100, loses parts | 0 of 8, flips over backwards |
| wing t2 / t1 / t3 | 0 of 100 | 99 of 100 |
| starter | 0 of 100 | 0 of 100 |

**Evidence for 20 m:** 3024 runs on all six tracks played on past it. 170 crossed it, 166 of them on the cliffs; none
finished later and 2 got farther, by at most 1.9 m. At 5, 10 and 15 m some gained 71 m or more. A car stuck on the big
climb now ends after 28 to 30 s; before, it rolled to and fro until its battery was empty, at 56 to 76 s.

Those runs had no rocket lit during the roll-back. 2692 with one (cliffs and hills, 2 rides, 90 cars, gas or bot, lit
16 to 19 m behind, held or let go after 0.5 s): 1799 went past 20 m, none lost more than 2 m against a run without the
end, the longest took 103 s. With the 20 m alone such a car lost up to a finish: 200 m instead of 420 m.

**Evidence for 36 m:** the ground ahead is out of sight when no point of the ground line from the seat to the right
edge, every 0.5 m, lies above the bottom edge. Reference build, moon rides 1 to 6 pooled, 863 x 360: 20 % of the steps at
24 m, 0.5 % at 36 m.

**Tried and dropped:**

| what | why |
|---|---|
| U t2 / t2 / t2 as the cliffs' reference build | misses 2 rides in 100, others on each Node build |
| big climb at 35 degrees, 28 m high, with a soft foot | tier-1 motors get up |
| last climb of the cliffs 16 m high instead of 7, length 440 | reference build finishes 7 of 8 rides, then its battery is empty |
| drops of 3.5 to 5 m on the cliffs | cars on two wheels break on landing |
| feet of the climbs that move from ride to ride | crashes near 300 and 385 m |
| craters of different width and depth | wing t2 / t1 / t3 misses 1 ride in 8 |

**Consequences:** letting go to roll back for a run-up works up to 20 m. A car that spins its wheels without rolling back
gets no new end. The cliffs' reference build has 4 to 5 % of its charge left: the track can't get longer. A car of
tier-3 parts jumps up to 22 m high on the moon and still loses sight of the ground. The fast computer car of the cliffs misses
3 rides in 100 and then stays where it ended. → [architecture](../architecture.md).

**Alternatives:**
| option | why not |
|---|---|
| end after some time without progress | a slow climb or a second try looks the same |
| only while the gas is held | letting go would keep a lost run going |
| camera zooms out during a jump | far layers scroll by the scale and would jump |
