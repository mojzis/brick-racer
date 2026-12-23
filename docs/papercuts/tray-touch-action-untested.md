---
title: No test notices a missing touch-action on the tray
tags: [ui, qa]
code: [src/style.css, e2e/garage.spec.ts, e2e/race.spec.ts]
status: fixed
---

**What happened:** with `touch-action: none` removed from `.side` and `.tray-slot`, all e2e
tests pass: the page has nothing to scroll, so Chromium sends no `pointercancel`.
**Cost:** a regression there would only show on a real phone.
**Fix:** `e2e/garage.spec.ts` asserts the computed `touch-action` (`e2e/race.spec.ts` for the
race controls). A real device is still untried.
