---
title: Architecture
tags: [architecture]
code: [src/]
---

<!-- Current state only. Change it together with the decision that changes it. -->

**Purpose:** static browser game; build a brick car, race it, buy parts.

**State:** no code yet. The layout below is the target from the
[decisions](decisions/); keep this file true as phases land.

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
| render | `src/render/` | drawing world and garage grid | reads sim state |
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
