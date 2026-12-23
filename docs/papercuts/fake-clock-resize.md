---
title: A resize is late under Playwright's paused clock
tags: [qa]
code: [e2e/helpers.ts::resizeFrozen]
status: fixed
---

**What happened:** with `page.clock` paused, `setViewportSize` can return before the page's
`resize` event. The garage layout tests listed the tray slots of the old size, then measured slots
that were hidden by then: `NaN` instead of a size.
**Cost:** one red CI run, green on the same commit.
**Fix:** `resizeFrozen` waits for the event. Use it, not `setViewportSize`, to measure a layout.
See also [the media query](fake-clock-media-query.md).
