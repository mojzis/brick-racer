---
title: Chrome swallows the tap after a quick touch drag
tags: [ui, qa]
code: [src/ui/garage-screen.ts, src/ui/tray.ts, src/ui/race-controls.ts, src/ui/press.ts, e2e/garage.spec.ts, e2e/helpers.ts]
status: fixed
---

**What happened:** after a CDP touch drag that lifts while still moving, the next tap sends
pointer events but no `click`; `touch-action: none` doesn't prevent it.
**Cost:** half a dozen probe runs.
**Fix:** `preventDefault` on `touchstart` of the stage, tray, race controls and `onPress` buttons. The phone "Race … back" e2e
test fails without it.
