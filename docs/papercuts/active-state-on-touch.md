---
title: ":active never comes for a finger, and a moving button loses clicks"
tags: [ui, qa]
code: [src/ui/pressed.ts, src/ui/press.ts, e2e/look.spec.ts]
status: fixed
---

**What happened:** with `preventDefault` on `touchstart` ([why](quick-touch-drag-swallows-tap.md))
Chrome sets no `:active`. And a button that moves down 2 px under the mouse gets no `click` from
a press at its top edge.
**Cost:** two probes in plan review.
**Fix:** `data-pressed` from pointer events; `onPress` acts on the release itself and compares it
with the button's resting box (`onButton`).
