---
title: Under Playwright's fake clock the frames before a key press vary
tags: [qa]
code: [e2e/computer-cars.spec.ts]
---

Two races with "the same" held keys differed by 0.12 s: `runFor` before `keyboard.down` gives a
number of idle sim steps that depends on where the paused clock stands.

To compare runs, press the key before the first `runFor`.
