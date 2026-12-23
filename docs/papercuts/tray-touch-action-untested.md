---
title: No test notices a missing touch-action on the tray
tags: [ui, qa]
code: [src/style.css, e2e/garage.spec.ts]
status: open
---

**What happened:** with `touch-action: none` removed from `.side` and `.tray-slot`, all e2e
tests pass: the page has nothing to scroll, so Chromium sends no `pointercancel`.
**Cost:** a regression there would only show on a real phone.
**Idea for a fix:** assert the computed style, or try on a device.
