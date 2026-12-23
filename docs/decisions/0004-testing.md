---
title: "0004: Vitest for sim and rules, Playwright for screens"
tags: [qa, dev]
code: [tests/, e2e/]
status: accepted
date: 2026-12-23
---

**Context:** balance and physics are easy to break and hard to see by eye.

**Decision:** Vitest for `src/sim`, `src/game`, `src/data` (headless, deterministic, real
planck, no mocks of the sim). Reference cases C1-C8 run as Vitest tests with a bot driver.
Playwright smoke tests at desktop and `Pixel 7 landscape`: build a valid car, race, see
results, buy a part, reload. ESLint + `tsc --noEmit` in `npm run check`.

**Consequences:** sim must not touch the DOM ([architecture](../architecture.md):
invariants). Tuning a number that moves C1/C2/C6/C7 must update the test or the data, never
weaken the expectation silently.

**Alternatives:**
| option | why not |
|---|---|
| Jest | Vitest shares Vite config, faster |
| only manual play tests | balance regressions go unseen |
