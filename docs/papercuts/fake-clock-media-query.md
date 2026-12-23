---
title: A media query change is late under Playwright's paused clock
tags: [qa]
code: [e2e/race.spec.ts]
status: open
---

**What happened:** with `page.clock` paused, `matchMedia` `change` arrives on a real frame,
after `expect(#rotate).toBeHidden()` already passes, so one `runFor` finds the race still paused.
**Cost:** one red run.
**Idea for a fix:** `expect.poll` around `runFor` after a turn.
