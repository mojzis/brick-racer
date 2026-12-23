---
title: Architecture
tags: [architecture]
code: [src/, vite.config.ts, .github/workflows/]
---

<!-- Current state only. Change it together with the decision that changes it. -->

**Purpose:** static browser game; build a brick car, race it, buy parts.

**State:** scaffold plus part data: `src/main.ts` sizes a full-viewport canvas to device
pixels (on load and resize), `src/render/` draws a placeholder picture and `src/data/` holds
the part table and the build grid; `src/sim/` checks a blueprint (`checkCar`), builds a track's ground, assembles a car in a
planck world, steps a race and drives it with a bot. The diagram, the other components, data shapes and
invariants are the target from the [decisions](decisions/).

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
| data | `src/data/` | part stats, prices, tracks | read by all |
| sim | `src/sim/` | blueprint → bodies/joints, stepping, bots | no DOM, no canvas |
| render | `src/render/` | canvas sizing, placeholder picture (now); world and garage grid | reads sim state |
| ui | `src/ui/` | screens: garage, race HUD, results, shop, settings | game state |
| game | `src/game/` | coins, inventory, records, save/load | localStorage |

**Key data shapes**

```ts
type Blueprint = { parts: { id: PartId; x: number; y: number }[] } // grid cells, origin bottom-left
type RunResult = { distance_m: number; time_s: number | null; finished: boolean;
                   airtime_s: number; flips: number; place: number | null; coins: number }
```

**Invariants**
- `src/sim/` imports nothing from `ui/`, `render/` or the DOM; it runs in Vitest.
- Same blueprint + same track + same input sequence → same `RunResult`.
- Prices and stats only in `src/data/`.
