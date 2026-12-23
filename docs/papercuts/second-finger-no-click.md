---
title: No click from a second finger
tags: [ui, qa]
code: [src/ui/press.ts, e2e/race.spec.ts]
status: fixed
---

**What happened:** browsers send `click` only for the primary pointer, so a button ignored a
tap while another finger (the gas thumb) was down. Single-finger and mouse tests passed.
**Cost:** `#back` and `#to-garage` shipped dead to the second thumb; found in review.
**Fix:** `onPress` reads touch events. Any new button reachable while a control is held uses it.
See also [swallowed tap](quick-touch-drag-swallows-tap.md).
