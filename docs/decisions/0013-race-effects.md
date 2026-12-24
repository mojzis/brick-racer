---
title: "0013: Race effects are read off the views, and frame time is measured alone"
tags: [ui, architecture, qa]
code: [src/render/effects.ts, src/ui/race-screen.ts, e2e/frame-time.spec.ts, playwright.config.ts]
status: accepted
date: 2026-12-24
---

**Context:** R18 of the [pitch](../pitch.md) wants dust, chips, landing puffs, a camera dip and
confetti, within 150 particles and 4 ms of drawing per frame (C19), calm under reduced motion (C20),
and with the same run results as before (C4).

**Decision:**
- `src/render/effects.ts` holds all particles and the dip. Its input is the `RaceView` after each sim
  step, the gas flag of that step, the ground line and the time passed. It never calls the sim.
- Events are found per sim step (a frame holds 0 to 6); particles and dip age by frame time, as the
  sim stands still after a finish. A long frame counts as 6 steps, as in the sim.
- Cap 150: the oldest makes room. Dust stops at 80, so that it never pushes out chips or confetti.
- The dip is added when the camera is made, never fed into `followHeight`.
- `prefers-reduced-motion` is read whenever an effect would start.
- Randomness is seeded, so tests repeat.
- Frame time is `performance.measure('race-draw')` around `drawRace`, sim excluded, in the QA build only.
- C19 has a Playwright project of its own, `frame-time`, that depends on the others and so runs last,
  with nothing beside it. Alone: `npx playwright test -g C19 --no-deps`.
- `e2e/effects.spec.ts` and `e2e/results.spec.ts` run in the `desktop` project only: what they check
  doesn't depend on the screen, or they set a size of their own. On both, the suite passes its 300 s.
  `e2e/race-look.spec.ts` runs on both. The canyon's tests too are desktop only ([0016](0016-canyon-gaps-and-falls.md)),
  which also says what effects do at a gap.

**Consequences:** a new effect needs something visible in a view. When any other e2e test fails, C19
doesn't run. `-g C19` without `--no-deps` runs the whole suite first.
`race-draw` sees the canvas calls, not the rasterising after them. Without a GPU that part is larger:
a gradient over the whole sky took a frame from 2.5 to 6.9 ms and the e2e suite from 3.7 to 6.9 min with
C19 unmoved. So the sky is plain bands and hills are simple convex shapes. After a change of the backdrop compare
the suite's time too. Tried and slower: layers and sky cached on canvases, each ridge as one outline,
`clearRect` first.
→ [architecture](../architecture.md).

**Alternatives:**
| option | why not |
|---|---|
| contact events from planck | the sim would serve the drawing; C4 at risk |
| particles as planck bodies | same, and slow |
| C19 beside the other tests | with 8 workers up to 4.4 ms for drawing that takes 1.7 ms alone |
| `test.skip` outside one project | QA expects no skips |
| timing the whole frame callback | mixes in the sim, which C19 doesn't limit |
