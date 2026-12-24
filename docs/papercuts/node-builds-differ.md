---
title: Two builds of one Node version run the sim differently
tags: [physics, qa, dev]
code: [tests/breaking.test.ts, tests/effects.test.ts]
status: open
---

**What happened:** `npm run check` passed on the distro Node and failed in CI on the official
build of the same version: `Math.sin`, `cos` and `atan2` differ in the last bits, and `LOW` on
bump seed 4 takes a hit right at the break threshold.

Again with `UPGRADED` on meadow, gas held: the runs drift apart after about 110 m. Near 119.9 m the car
is 0.30 s in the air and falls at 1.60 m/s on the official build, 0.17 s and 0.25 m/s on the distro
one, so one counts a landing more. `tests/effects.test.ts` looks at the first 110 m only.

**Cost:** each time a red CI run after a green local one.
**Idea for a fix:** no test may sit on the edge of a threshold; run `check` with the official
build (`PATH=<node>/bin:$PATH`) after sim changes.
