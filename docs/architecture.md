---
title: Architecture
tags: [architecture]
code: [src/, vite.config.ts, .github/workflows/]
---

<!-- Current state only. Change it together with the decision that changes it. -->

**Purpose:** static browser game; build a brick car, race it, buy parts.

**State:** the garage (`src/game/`, `src/ui/`) and a headless sim for track 1 (`src/data/`,
`src/sim/`). The race screen is a stub: the built car on flat ground, no physics. Coins, shop,
results and saving don't exist; the diagram shows the target from the [decisions](decisions/).

**Build:** Vite, base path `/brick-racer/`. `ci.yml` runs `check` and `e2e`; `deploy.yml`
publishes `dist/` to GitHub Pages from `main`.

```mermaid
flowchart LR
  data[(parts + tracks config)] --> sim
  save[(localStorage)] <--> game
  game[game state: coins, owned parts, car, records] --> garage
  garage -- car blueprint --> sim[sim: planck world, fixed step]
  input[keys / touch] --> sim
  sim --> render[canvas render]
  sim -- run result --> game
  game --> shop
```

| component | code | owns | talks to |
|---|---|---|---|
| data | `src/data/` | part stats, build grid, tracks, sim tunables; later prices | read by all |
| sim | `src/sim/` | blueprint check, blueprint → planck bodies/joints, stepping, run end, stunts, bot | planck; no DOM, no canvas |
| render | `src/render/` | canvas sizing, screen ↔ cell geometry, the one part drawing, garage grid, race stub | reads blueprint; no state |
| ui | `src/ui/` | screens: garage (tray, dragging, Race button), race stub; later HUD, results, shop, settings | game, render, `checkCar`, `looseParts` |
| game | `src/game/` | garage state and placement rules (in memory); later coins, records, save/load | sim geometry; no DOM |

`index.html` holds the static screens and the portrait hint (CSS only); `src/main.ts` is start-up.

**Garage drag** ([0007](decisions/0007-garage-rules.md))

```mermaid
stateDiagram-v2
  idle --> dragging: pointerdown on tray slot or part
  dragging --> idle: pointerup (place, move or remove)
  dragging --> idle: pointercancel, resize, rotation, blur, screen change (no change)
```

**Sim API** (`createRace`, `runBot`, `checkCar`)

```mermaid
flowchart LR
  B[Blueprint] --> C[checkCar] --> A[assembleCar] --> R[Race]
  T[Track] --> R
  K[Controls, per step of 1/60 s] --> R
  R -- "view(): RaceView" --> K
  R -- "result: SimResult or null" --> O[caller]
```

**Key data shapes**

```ts
type GarageState = { owned: Partial<Record<PartId, number>>; blueprint: Blueprint }
type Blueprint = { parts: { id: PartId; x: number; y: number }[] } // bottom-left cell, y up
type CarCheck  = { ok: true }
  | { ok: false; missing: ('seat'|'wheel'|'motor'|'battery')[];
      problems: ('disconnected'|'overlap'|'out-of-bounds'|'unknown-part')[] }
type Controls  = { gas: boolean; brake: boolean; tilt: -1 | 0 | 1 }  // 1 = nose up
type RaceView  = { parts: { id: PartId; index: number; x_m: number; y_m: number; angle_rad: number }[];
                   angle_rad: number; distance_m: number; speed_m_s: number;
                   battery: number /* 0..1 */; time_s: number }
type SimResult = { distance_m: number; time_s: number | null /* null unless finished */;
                   finished: boolean; airtime_s: number; flips: number;
                   end: 'head' | 'finish' | 'battery' | 'timeout' }
type RunResult = SimResult & { place: number | null; coins: number } // not built yet
```

**Invariants**
- Garage: for every part, on the grid + remaining = owned; parts never overlap or leave the grid.
- `looseParts` is non-empty exactly when `checkCar` reports `disconnected`.
- Race is enabled exactly when `checkCar(...).ok`.
- `src/game/` imports nothing from `ui/` or `render/` and uses no `window` or `document` (lint).
- Only `src/render/grid-geometry.ts` converts between screen (y down) and cells (y up).
- `src/sim/` and `src/data/` import nothing from `ui/`, `render/` or the DOM (lint).
- `src/sim/` uses no `Math.random`, `Date` or `performance` (lint).
- Same blueprint + same track + same input sequence → same result, in one JS engine. Part
  order in the blueprint doesn't matter.
- Every run ends: finish, head (on the ground, not the start wall), battery (empty, and at
  rest or making no progress), or the run cap.
- Races share no state; each has its own planck world. planck's global settings stay as shipped.
- Tunables, stats and prices only in `src/data/`.
