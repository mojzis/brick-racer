---
title: "QA: brick-racer"
tags: [qa]
code: [tests/, e2e/]
tiers:
  - name: fast
    cmd: npm run check
    when: every change
    expect: {collected_min: 0, skips: [], warnings_max: 0, seconds: [0, 180]}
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
| C9 ladder car fails new tracks | bounds | `npx vitest run -t C9` | proposed |
| C10 new reference builds finish | reference | `npx vitest run -t C10` | proposed |
| C11 no car wins all new tracks | bounds | `npx vitest run -t C11` | proposed |
| C12 starter fails every meadow variant | bounds | `npx vitest run -t C12` | proposed |
| C13 determinism, every track | invariant | `npx vitest run -t C13` | proposed |
| C14 slower ladder pace | bounds | `npx vitest run -t C14` | proposed |
| C15 v1 save on the big grid | invariant | `npx vitest run -t C15` | proposed |
| C16 zoom fits a phone | reference | `npx playwright test -g C16` | proposed |
| C17 shop captions | reference | `npx playwright test -g C17` | proposed |
| C18 favicon served | reference | `npx playwright test -g C18` | proposed |
| C19 race frame budget | bounds | `npx playwright test -g C19` | proposed |
| C20 reduced motion | reference | `npx playwright test -g C20` | proposed |
| C21 birds: per ride, one shove, never motor or battery | invariant | `npx vitest run -t birds` | proposed |
| C22 rocket up: own button and fuel, saved | reference | `npx vitest run -t lift && npx playwright test -g lift` | proposed |

Cases C1-C8 are defined in [docs/pitches/v1.md](docs/pitches/v1.md#reference-cases), C9 on in
[docs/pitch.md](docs/pitch.md#reference-cases), C21 and C22 in [0020](docs/decisions/0020-birds-and-rockets-that-point-up.md).

**Diff vs main:** run C1, C2, C6, C7 (and C14 once it exists) on both refs and compare distances and coins.

**Project-specific non-evidence:** a screenshot of the garage alone; a race that "runs"
without a `RunResult` check; balance tests whose thresholds were loosened in the same diff.

**Known flaky:** none yet; link papercuts here.
