---
title: Architecture
tags: [architecture]
code: [src/, vite.config.ts, .github/workflows/]
---

<!-- Current state only. Change it together with the decision that changes it. -->

**Purpose:** static browser game; build a brick car, race it, buy parts.

**State:** garage, race on track 1, results and coins. Coins and records are in memory only.
Shop and saving don't exist; the diagram shows the target from the [decisions](decisions/).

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
| data | `src/data/` | part stats, build grid, tracks, sim tunables, coin rates and prices | read by all |
| sim | `src/sim/` | blueprint check, blueprint → planck bodies/joints, stepping, run end, stunts, bot | planck; no DOM, no canvas |
| render | `src/render/` | canvas sizing, screen ↔ cell geometry, race camera (screen ↔ world), the one part drawing, garage grid, race scene | reads blueprint and view; no state |
| ui | `src/ui/` | screens: garage (tray, dragging, Race button), race (loop, HUD, keys and touch buttons), results, `onPress` for the screen-changing buttons; later shop, settings | game, render, sim |
| game | `src/game/` | garage state and placement rules, coins of a run, progress, fixed-step accumulator (all in memory); later save/load | sim types and geometry; no DOM |

`index.html` holds the static screens and the portrait hint (CSS only); `src/main.ts` is start-up.

**Screens** ([0008](decisions/0008-race-and-coins.md))

```mermaid
stateDiagram-v2
  garage --> race: Race
  race --> paused: tab hidden or turn hint
  paused --> race: back again (controls released)
  race --> results: 1 s after the run ends, or #back (quit)
  results --> garage: #to-garage (ignores the first 500 ms)
```

The race loop (`requestAnimationFrame`) runs only in `race`, one at a time. It steps the sim at
`PHYSICS.step_s` and draws between the last two views.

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
  Q[quit] --> R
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
                   end: 'head' | 'finish' | 'battery' | 'timeout' | 'quit' }
type RunResult = SimResult & { place: number | null /* null: no computer cars yet */; coins: number }
type Progress  = { coins: number; best_m: Partial<Record<string /* track id */, number>> }
```

**Invariants**
- Garage: for every part, on the grid + remaining = owned; parts never overlap or leave the grid.
- `looseParts` is non-empty exactly when `checkCar` reports `disconnected`.
- Race is enabled exactly when `checkCar(...).ok`.
- Only `src/render/camera.ts` converts between race screen and world.
- `src/game/` imports nothing from `ui/` or `render/` and uses no `window` or `document` (lint).
- Only `src/render/grid-geometry.ts` converts between screen (y down) and cells (y up).
- `src/sim/` and `src/data/` import nothing from `ui/`, `render/` or the DOM (lint).
- `src/sim/` uses no `Math.random`, `Date` or `performance` (lint).
- Same blueprint + same track + same input sequence → same result, in one JS engine. Part
  order in the blueprint doesn't matter.
- Every run ends: finish, head (on the ground, not the start wall), battery (empty, and at
  rest or making no progress), the run cap, or quit.
- `#race`, `#back` and `#to-garage` work while other fingers are down (`src/ui/press.ts`).
- A run is credited exactly once, and the race never writes the garage's blueprint.
- Tilt torque is `airTiltTorque_nm` while no part is on the ground, else `tiltTorque_nm`.
- No sim time passes while paused; one frame runs at most `PHYSICS.maxStepsPerFrame` steps.
- Races share no state; each has its own planck world. planck's global settings stay as shipped.
- Tunables, stats and prices only in `src/data/`.
