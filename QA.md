---
title: "QA: brick-racer"
tags: [qa]
code: [tests/, e2e/]
tiers:
  - name: fast
    cmd: npm run check
    when: every change
    expect: {collected_min: 0, skips: [], warnings_max: 0, seconds: [0, 60]}
  - name: e2e
    cmd: npm run e2e -- --trace off
    when: any change in src/ui/, src/render/ or index.html; before merge
    expect: {collected_min: 0, skips: [], warnings_max: 0, seconds: [0, 300]}
---

<!-- Principles: https://mojzis.github.io/clauding/principles/qa/. Tiers live in frontmatter only. -->
<!-- collected_min is 0 until the first phase adds tests; raise it in the same commit. -->

**Prerequisites:** Node 26, `npm ci`. Playwright uses the preinstalled Chromium
(`npx playwright install chromium` on a fresh machine).

**Selection**
| change | run |
|---|---|
| docs only | nothing |
| `src/data/` (stats, prices, tracks) | fast; all balance oracles |
| `src/sim/`, `src/game/` | fast |
| `src/ui/`, `src/render/`, `index.html` | fast + e2e + look at it: desktop and phone landscape |
| `package.json`, CI | fast + e2e |

**Oracles**
| name | kind | check | status |
|---|---|---|---|
| C1 starter can't finish | bounds | `npx vitest run -t C1` | proposed |
| C2 tier-1 upgrade finishes | reference | `npx vitest run -t C2` | proposed |
| C3 top-heavy tips | reference | `npx vitest run -t C3` | proposed |
| C4 determinism | invariant | `npx vitest run -t C4` | proposed |
| C5 invalid car blocked | reference | `npx vitest run -t C5` | proposed |
| C6 economy pacing | bounds | `npx vitest run -t C6` | proposed |
| C7 bots beat starter | reference | `npx vitest run -t C7` | proposed |
| C8 save survives reload | invariant | `npx playwright test -g C8` | proposed |

Cases are defined in [docs/pitch.md](docs/pitch.md#reference-cases).

**Diff vs main:** run C1, C2, C6, C7 on both refs and compare distances and coins.

**Project-specific non-evidence:** a screenshot of the garage alone; a race that "runs"
without a `RunResult` check; balance tests whose thresholds were loosened in the same diff.

**Known flaky:** none yet; link papercuts here.
