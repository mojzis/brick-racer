---
title: "0009: Breaking and special parts"
tags: [physics, domain, ui]
code: [src/sim/breaking.ts, src/sim/forces.ts, src/sim/race.ts, src/data/parts.ts, src/game/own.ts, playwright.config.ts]
status: accepted
date: 2026-12-23
---

**Context:** R3, R5 and R7 of the [pitch](../pitches/v1.md) leave open what breaks, what each shop
part does and how to test parts before the shop exists. Builds on [0006](0006-sim-rules.md).

**Decision:**
- **A hit** is the sum of the track's normal impulses on one part in one step; above 70 N·s
  it cuts all welds of that part. Seat, wheels and bumpers are never hit off, nor is a spring
  that carries a wheel: its hits are that wheel's own bumps.
- **The car** is what still reaches the seat through welds, plus the wheels on it. The rest is
  lost for the run, bumpers on a lost brick included. Lost parts count for nothing.
- A lost battery takes its share of the charge. Without any motor, battery or wheel the car
  drags to a stop and ends `broken` (tie order: head, finish, broken or battery, timeout).
- **Tilt** stops once no motor, battery or wheel is left: a wreck would tumble to the run cap
  and farm flips. An empty battery keeps tilt; rockets and wings work on a wreck.
- **Crash second:** `coast()` steps the world after `head`; result and gauges are fixed.
- **Spring:** only the wheel hanging on it takes its frequency (5, 4.3, 3.7 Hz). planck derives
  stiffness from the two joined bodies, so all tiers weigh 2 kg and are tuned by sag. That wheel's damping ratio is 1.2 (others 0.7),
  so fast cars stay on their wheels.
- **Mount order:** a wheel hangs on a part above it, else beside it, else below; on one side a
  spring first, then the lower x. So a spring beside or below a wheel does nothing while
  another part is above the wheel.
- **Wing:** damps the seat's rotation, flips included; capped so a small wreck can't be
  thrown the other way.
- **Rocket:** hold to burn; pushes along the seat's heading, shared by mass. Own fuel; a lost
  one takes it along. A burning rocket holds off the stopped rules; unburnt fuel doesn't.
- **Bumper** tiers are 1, 2 and 3 cells tall. Tier 1 weighs 4 kg so that it gets hit at all.
- **QA build:** `vite build --mode qa` reads owned parts from `?own=id:count,…`. The production
  bundle has none of it (an e2e test checks).

**Consequences:** the threshold has a narrow band (above 63, at most 75) set by the bot's
runs on track 1; new tracks must recheck it. → [architecture](../architecture.md).

**Alternatives:**
| option | why not |
|---|---|
| planck's joint reaction force as the break test | breaks welds under load, not the part that was hit |
| rocket force on the seat alone | loads the welds and turns the car |
| a shop cheat in the production build | a kid finds it |
