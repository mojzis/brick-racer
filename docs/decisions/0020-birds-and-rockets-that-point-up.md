---
title: "0020: Three tracks with birds, and rockets that point up"
tags: [domain, physics, ui]
code: [src/data/bird-tracks.ts, src/data/tracks.ts, src/data/computer-cars.ts, src/data/physics.ts, src/sim/birds.ts, src/sim/forces.ts, src/sim/breaking.ts, src/sim/race.ts, src/game/garage.ts, src/game/save.ts, src/render/draw-bird.ts, src/render/bird-landmarks.ts, src/render/draw-garage.ts, src/ui/garage-screen.ts, src/ui/race-controls.ts, src/ui/tracks-screen.ts, src/style.css, tests/bird-tracks-sweep.test.ts]
status: accepted
date: 2026-12-28
---

**Context:** the ladder ends at the moon, no track has a danger besides the ground, and every rocket
pushes the same way with one button. Extends [0009](0009-breaking-and-special-parts.md) (rocket, breaking),
[0011](0011-tracks-and-computer-cars.md) (ladder), [0015](0015-each-ride-differs.md) (rides) and
[0017](0017-cliffs-moon-and-rolled-back.md) (tracks, views).

**Decision, tracks:** 7 to 9 unlock in order after the moon.

| track | length | tests |
|---|---|---|
| beach | 450 m | endurance over dunes, 7 birds; the easy one after the moon |
| volcano | 480 m | strong motor: a climb of about 36 degrees up to 34 m, 6 gaps, 9 birds |
| islands | 520 m, gravity 6 m/s² | level flight: 9 gaps, 8 birds |

**Decision, birds** (`Track.birds`, `src/sim/birds.ts`):
- A bird swoops to and fro over its spot, low in the middle. Its path is a function of time; only where on it
  the bird starts comes from the ride's seed, on a random stream of its own. All cars of a race meet the same birds.
- It is no planck body: it is no ground, no landing, no head hit.
- Touched, it shoves the car once, `mass_kg` times the speed at which the two meet, then flies away.
- That impulse counts for `breakImpulse_ns`: a car faster than about 10 m/s loses the brick, wing, spring or
  rocket that was hit. **Motor and battery stay on:** losing one ends the run, and a bird is a nuisance, not the end.
- Cards of these tracks show a few of their birds. **Picker:** 3 x 3 cards, 5 x 2 in a window at most 420 px high, where
  three rows leave pictures of 23 px (568 x 320 with a notch), 2 x 5 in a narrow one.

**Decision, rockets:**
- A **tap** on a placed rocket turns it up, the next one forward again; a drag moves it as it is. A round badge
  on the rocket shows that it can be turned. Any other part ignores a tap.
- `up?: true` on a part of the blueprint, saved with it. Absent = forward, so older saves need nothing.
- **Two buttons,** one per direction, each only on a car with such a rocket, each with its own fuel and icon
  turned that way. Both can be held. Two rockets of one direction still burn together.
- **Keys:** `ArrowUp` fires those that point up, `W` those that point forward. On a car without one that points
  up `ArrowUp` fires forward, as before.
- Up is up from the seat, so tilting steers it. It pushes `liftFactor` (2) times its thrust: with 1 the first
  rocket doesn't lift the starter car.

**Evidence,** bot, rides 1 to 20 finished, official Node 26.15.1, `U` and builds as in 0017:

| car | beach | volcano | islands |
|---|---|---|---|
| the moon's reference build | 20 | 0 | 20 |
| the cliffs' reference build | 17 | 20 | 17 |
| U t2 / t1 / t2, the canyon's reference build | 20 | 12 | 11 |
| U t1 / t1 / t2, cheapest that finishes the junkyard | 18 | 1 | 0 |
| starter | 0 | 0 | 0 |
| each of the three computer cars | 20 | 20 | 20 |

The computer cars also finish rides 21 to 60. **C14:** all steps up to the moon as in [0019](0019-slower-coins.md);
beach 11 -> 22.5 runs, volcano 12 -> 23.5, islands 13 -> 24.5, ratios 1.88 to 2.05. The scripted kid owns every
part by then and finishes each at the first try, on the volcano with its cliffs' car.

**Alternatives:**

| option | why not |
|---|---|
| birds as planck bodies | they would count as landings and head hits, and stop a car dead |
| a bird may knock off motor and battery | ended nearly every run it hit |
| one rocket button and a switch for the active one | two taps in mid-air, and never both at once |
| four directions | down and back help no car; more taps to the one wanted |
| a separate part 'lift rocket' | doubles the shop's rocket cards for the same thing |

**Consequences:** no new part to save for: the new tracks are three more places to race, not a longer
climb. The bot fires no rockets and dodges no birds. With the last descent of the volcano 1.4 m deeper its fast
computer car loses its battery on ride 15. A car needs both kinds of rocket to use both buttons, so the second one has to be bought. The fast QA tier takes about 25 s longer.
→ [architecture](../architecture.md).
