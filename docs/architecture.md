---
title: Architecture
tags: [architecture]
code: [src/, vite.config.ts, .github/workflows/]
---

<!-- Current state only. Change it together with the decision that changes it. -->

**Purpose:** static browser game; build a brick car, race it, buy parts.

**State:** headless sim for track 1 (`src/data/`, `src/sim/`), tested in Vitest, not yet on
screen: `src/main.ts` sizes a full-viewport canvas to device pixels (on load and resize) and
`src/render/` draws a placeholder picture. `game/`, `ui/` and saving don't exist; they are
the target from the [decisions](decisions/).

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
| render | `src/render/` | canvas sizing, placeholder picture (now); world and garage grid | reads sim state |
| ui | `src/ui/` | screens: garage, race HUD, results, shop, settings | game state |
| game | `src/game/` | coins, inventory, records, save/load | localStorage |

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
- `src/sim/` and `src/data/` import nothing from `ui/`, `render/` or the DOM (lint).
- `src/sim/` uses no `Math.random`, `Date` or `performance` (lint).
- Same blueprint + same track + same input sequence → same result, in one JS engine. Part
  order in the blueprint doesn't matter.
- Every run ends: finish, head (on the ground, not the start wall), battery (empty, and at
  rest or making no progress), or the run cap.
- Races share no state; each has its own planck world. planck's global settings stay as shipped.
- Tunables, stats and prices only in `src/data/`.
