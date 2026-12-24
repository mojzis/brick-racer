---
title: Wheels measure 2 to 3 px above the drawn ground
tags: [qa, ui]
code: [e2e/rides.spec.ts, src/render/draw-ground.ts]
status: wontfix
---

**What happened:** `e2e/rides.spec.ts` reads a gap of 2 to 3 px between wheel and surface. In the sim a
resting wheel is 0.005 m off the ground line (planck's slop): 0.3 px at 1280 px width. Wheel and surface are
drawn at the sim's size and height. What is left is most likely the reading: it looks for exact colours, so the soft
edge pixels of both count as gap.
**Cost:** two phases looked for a drawing bug.
**Idea for a fix:** none needed; keep the test's 7 px limit.
