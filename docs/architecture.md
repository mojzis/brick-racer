---
title: Architecture
tags: [architecture]
code: [src/, public/, vite.config.ts, .github/workflows/]
---

<!-- Current state only. Change it together with the decision that changes it. -->

**Purpose:** static browser game; build a brick car, race it, buy parts.

**State:** garage, shop, nine tracks (gaps to fall into from the fourth on, a third of the gravity on the sixth, birds on the last three) that unlock in turn, races with breaking parts and
optional computer cars, results and coins, settings. The game is saved in the browser.

**Build:** Vite, base path `/brick-racer/`. `ci.yml` runs `check` and `e2e`; `deploy.yml`
publishes `dist/` to GitHub Pages from `main`. A QA build (`--mode qa`, `dist-qa/`, never
deployed) takes owned parts from `?own=` for e2e ([0009](decisions/0009-breaking-and-special-parts.md))
and then leaves storage alone.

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
| data | `src/data/` | part stats, build grid (24 x 12 cells of 0.5 m), tracks in unlock order with their gaps, their gravity, their birds and the features that differ per ride, computer-car builds, sim tunables, coin rates, replay share and prices | read by all |
| sim | `src/sim/` | blueprint check, a track's ride for a seed (`rideTrack`), ground (one chain per ledge between gaps), blueprint → planck bodies/joints, stepping, breaking, wings and rockets, birds (`birds.ts`), run end, stunts, bot | planck; no DOM, no canvas |
| render | `src/render/` | canvas sizing, screen ↔ cell geometry with the garage's zoom and pan, race camera (screen ↔ world; as wide as the car needs, at least 24 m, or what the track's look asks for ([0017](decisions/0017-cliffs-moon-and-rolled-back.md)); never deeper than 1 m below the ground line), the one part drawing, the order parts cover each other (`drawOrder`: by row, wheels last), garage grid with its floor and motion curves, race scene (`draw-backdrop.ts`: sky, far layers, landmark; `draw-ground.ts`: ground, wall, marks, flag; `draw-bird.ts`), particles and camera dip (`effects.ts`, [0013](decisions/0013-race-effects.md)), the palette (every colour; `style.css` mirrors it, [0012](decisions/0012-palette.md)), each track's look; `drawFaded` for computer cars and a dragged part's origin (drawn opaque on one reused offscreen canvas, then composited once) | reads blueprint and view; no state but that canvas and the effects of the running race |
| ui | `src/ui/` | `app.ts` holds the game state and saves it; screens: garage (dragging, zoom, pan, Race button) with its paged tray, track picker, computer cars of a race, race (loop, HUD, keys and touch buttons, fuel per rocket direction, effects), results (coins count up), shop with its panel `#shop-info` (`shop-info.ts`, [0018](decisions/0018-shop-captions.md)), settings; `onPress` for tap buttons, `data-pressed` on held ones | game, render, sim |
| game | `src/game/` | garage state and placement rules, prices and purchase, the shop's stat shares and the best owned part of a kind (`part-stats.ts`), coins of a run, place, progress and unlock, the saved record, QA `own` parsing, fixed-step accumulator | sim types and geometry, localStorage; no `window` or `document` |

`index.html` holds the static screens and the portrait hint (CSS only); `src/main.ts` is start-up. `public/`
holds the favicon and the touch icon, copied as they are. After a change of `public/favicon.svg` or of
the brick or sky colours, render the touch icon again, from the repo root:

```sh
sed 's#viewBox="0 0 32 32">#viewBox="-6 -6 44 44"><path fill="\#9fd8f0" d="M-6-6h44v44H-6z"/>#' public/favicon.svg |
  rsvg-convert -w 180 -h 180 | magick png:- -alpha off -strip public/apple-touch-icon.png
```

**Screens** ([0008](decisions/0008-race-and-coins.md))

```mermaid
stateDiagram-v2
  garage --> tracks: Race
  tracks --> garage: #tracks-back
  tracks --> race: tap on an open card
  race --> paused: tab hidden or turn hint
  paused --> race: back again (controls released)
  race --> results: 1 s after the run ends (saved already), or #back (quit, or skip the second)
  results --> garage: #to-garage (ignores the first 500 ms)
  garage --> shop: #to-shop
  shop --> garage: #shop-back
  garage --> settings: #to-settings
  settings --> garage: #settings-back, or #start-over-hold held 2 s
```

The race loop (`requestAnimationFrame`) runs only in `race`, one at a time. It steps the sim at
`PHYSICS.step_s` and draws between the last two views. When the run ends the controls drop; after a `head` or `fall` end
the loop keeps calling `coast()` for that second, else the player's car stands still.

**Shop** ([0010](decisions/0010-shop-save-and-flip-cap.md), [0018](decisions/0018-shop-captions.md)): the first tap on any
card selects it and fills the panel; only a card that can be bought gets a buy button, and only that buys.
The panel is rebuilt from the wallet on every update, and empty without a selection. Its bars grow (`element.animate`)
only when the selected or the best owned part changes; `data-share`, `data-best` and labels are final at once.

**Effects** ([0013](decisions/0013-race-effects.md)): each frame ages the particles and the dip by its
time, then `effects.step(view, gas)` follows every sim step and finds what starts: dust, chips,
feathers, landings. A finish throws confetti. `#stage[data-particles]` has the live count during a race.
Results, quit and a new race start without any.

**Results:** `data-value`, labels and the split are final in the first frame; the text of the coins
won and of all coins counts up to them in 450 ms, before `#to-garage` opens. Under
`prefers-reduced-motion` it is final at once.

**Frame time:** the QA build measures `race-draw` around `drawRace`; the `frame-time` project of
`playwright.config.ts` checks it (C19) after all other e2e tests, alone.

**Rides** ([0015](decisions/0015-each-ride-differs.md)): a pick in the track picker draws a seed (`app.ts`);
`RaceScreen.start` makes the ride from it once, for the race, the drawn ground, the effects and the
computer cars. `#stage[data-seed]` has it during a race. The picker draws the declared track, on a grid for nine cards (5 x 2 on a phone on its side).
Open cards show what their finish pays now, `+50` or `+20` ([0019](decisions/0019-slower-coins.md)).

**Computer cars** ([0011](decisions/0011-tracks-and-computer-cars.md)): one `Race` each, driven by
`botControls`, the same number of steps per frame as the player, paused with it, drawn pale behind
it. A second unseen set, new for every race (`src/ui/computer-cars.ts`), runs ahead a few steps per frame of a
race. At the player's end each runs on only until `decided` (`src/game/place.ts`), so the place is
there when the result appears.

**Saving** ([0010](decisions/0010-shop-save-and-flip-cap.md))

```mermaid
flowchart LR
  L[(localStorage)] -- "readSave, once at start" --> A[app state]
  A -- "storeSave after a drop that changed the build, a run ending (before the results), a purchase, the toggle, a start over" --> L
```

A save without `grid` is from the 12 x 8 grid: `readSave` moves its build to the bottom middle, in
memory, until something is saved ([0014](decisions/0014-bigger-grid-and-view.md)).

**Garage gestures** ([0007](decisions/0007-garage-rules.md), [0014](decisions/0014-bigger-grid-and-view.md))

```mermaid
stateDiagram-v2
  idle --> dragging: pointerdown on tray slot or part
  dragging --> idle: pointerup (place, move, remove, or turn a tapped rocket)
  dragging --> idle: pointercancel, resize, rotation, blur, screen change (no change)
  idle --> panning: pointerdown on empty grid
  panning --> idle: pointerup, or as above
  dragging --> pinching: second finger on the stage, part moved less than 8 px (no change)
  panning --> pinching: second finger on the stage
  pinching --> waiting: one finger lifts
  waiting --> idle: the other lifts
  pinching --> idle: as above
```

Three zoom steps, `#stage[data-zoom]` 0 (whole grid) to 2: pinch, wheel (`wheel.ts`), `#zoom-out` and
`#zoom-in`. The garage fits the view to the build on load, when shown and after a start over.
`#grid-view` is the visible area; the stage goes on under the tray and the zoom buttons.

After a drop on the grid that changed the build the part snaps; after a refused one it wobbles
(`#stage[data-motion]`, at most 250 ms). Only the drawing moves: build and save change at the drop.
The refused cells stay marked as long.
Frames run only during a motion; a new drag, resize, blur or screen change ends it. None under
`prefers-reduced-motion`.

**Birds** ([0020](decisions/0020-birds-and-rockets-that-point-up.md)): each `Race` has its own flock, the same
on every car of a ride, and steps it before the world; `coast()` too. `#stage[data-birds]` has their places during a race.

**Rockets:** `up` on a placed rocket makes it push up from the seat, else forward. `#stage` shows one button per
direction on the car, `[data-control="rocket"]` and `[data-control="lift"]`, each with its own fuel.

**Pressed buttons:** `src/ui/pressed.ts` sets `data-pressed` while a pointer is on a button; it goes
on lift, slide-off, cancel, blur, disabling and hiding. Race controls use `data-on` instead. A press held
through a blur, a hidden tab or a hidden screen doesn't act when it is lifted (`onPress`).

**Sim API** (`rideTrack`, `createRace`, `runBot`, `checkCar`)

```mermaid
flowchart LR
  B[Blueprint] --> C[checkCar] --> A[assembleCar] --> R[Race]
  T[declared Track] --> Ri["rideTrack"]
  S["seed, 0 = as declared"] --> Ri
  Ri -- "Track: moved features, own bumps" --> R
  K[Controls, per step of 1/60 s] --> R
  R -- "view(): RaceView" --> K
  Q[quit] --> R
  Co["coast(), after a head or fall end"] --> R
  R -- "result: SimResult or null" --> O[caller]
```

**Key data shapes**

```ts
type GarageState = { owned: Partial<Record<PartId, number>>; blueprint: Blueprint }
type Blueprint = { parts: { id: PartId; x: number; y: number; up?: true /* only a rocket */ }[] } // bottom-left cell, y up
type CarCheck  = { ok: true }
  | { ok: false; missing: ('seat'|'wheel'|'motor'|'battery')[];
      problems: ('disconnected'|'overlap'|'out-of-bounds'|'unknown-part')[] }
type Controls  = { gas: boolean; brake: boolean; tilt: -1 | 0 | 1 /* 1 = nose up */;
                   rocket?: boolean /* those that point forward */; lift?: boolean /* up */ }
type RaceView  = { parts: { id: PartId; index: number; x_m: number; y_m: number; angle_rad: number;
                            attached: boolean; burning: boolean; up?: true }[];  // same parts and order all run
                   angle_rad: number; distance_m: number; speed_m_s: number;
                   battery: number /* 0..1 of the charge at the start */;
                   rocket: Fuel | null; lift: Fuel | null /* null without such a rocket */;
                   birds?: { x_m: number; y_m: number; left: boolean; scared: boolean }[]; time_s: number }
type Fuel      = { fuel: number /* 0..1 */; burning: boolean }
type SimResult = { distance_m: number; time_s: number | null /* null unless finished */;
                   finished: boolean; airtime_s: number; flips: number;
                   tippedBack?: boolean /* only with 'head': over backwards */;
                   end: 'head' | 'fall' | 'finish' | 'battery' | 'broken' | 'slope' | 'timeout' | 'quit' }
type RunResult = SimResult & { place: 1 | 2 | 3 | 4 | null /* null without computer cars */; coins: number }
type Progress  = { coins: number; best_m: Partial<Record<string /* track id */, number>>;
                   best_s: Partial<Record<string /* track id */, number>> /* finished runs */ }
type Wallet    = { coins: number; owned: GarageState['owned'] }
type SaveV1    = Wallet & { version: 1; blueprint: Blueprint; best_m: Progress['best_m'];
                            best_s: Progress['best_s']; computerCars: boolean;
                            grid: { width: number; height: number } /* absent: from the 12 x 8 grid */ }
                 // localStorage key 'brick-racer:save'
```

**Invariants**
- Seat, wheels, bumpers and springs carrying a wheel are never hit off; all but the seat still fall
  with what they hang on. A wheel on a spring has its frequency and `springDampingRatio`.
- A bird hits a car at most once, is no ground, and never knocks off a motor or battery.
- Garage: for every part, on the grid + remaining = owned; parts never overlap or leave the grid.
- The view never leaves the grid and 0.65 cell around it, room for the largest wheel. A press counts
  only in the visible area, a drop places or keeps a part only there.
- A build's place on the grid never changes its run.
- The race camera's scale follows from the car at the start and `TrackLook.view`, and is fixed for a race, but for a resize (`#stage[data-across]`, metres).
- `looseParts` is non-empty exactly when `checkCar` reports `disconnected`.
- Race is enabled exactly when `checkCar(...).ok`.
- Only `src/render/camera.ts` converts between race screen and world.
- `src/game/` imports nothing from `ui/` or `render/` and uses no `window` or `document` (lint).
- Only `src/render/grid-geometry.ts` converts between screen (y down) and cells (y up).
- `src/sim/` and `src/data/` import nothing from `ui/`, `render/` or the DOM (lint).
- `src/sim/` uses no `Math.random`, `Date` or `performance` (lint): the seed of a ride is never drawn there.
- All cars of a race, the drawn ground and the effects use one ride.
- `Track.gaps` names points of the track, never the last; there is no ground from one to the next point ([0016](decisions/0016-canyon-gaps-and-falls.md)).
- The sides of a gap are no ground: no head hit, no landing, no grip.
- Gravity is read through `gravityOf(track)` only.
- A ride keeps its track's length, flat start, order of points and every point outside `features`.
- Same blueprint + same track + same seed + same input sequence → same result, in one **build** of a JS
  engine: builds of one version differ in `Math.sin`, `cos` and `atan2`. Part order in the
  blueprint doesn't matter.
- Every run ends: finish, head (on the ground, not the start wall or the side of a gap), fall (only on a track with gaps: the seat
  6 m below the lowest ground, or a part down in a gap and the seat within 0.5 m for 2 s), battery (empty) or broken
  (no motor, battery or wheel left), both once at rest or making no progress with no rocket
  burning, slope (the seat more than 20 m behind its farthest point and not moving forward, with no rocket burning, with
  charge and able to drive; else battery or broken), the run cap, or quit.
- The attached parts are those reaching the seat through welds, plus their wheels. They only
  shrink, and only they ground, drive, tilt, damp, burn or store charge.
- The seat is never lost: camera, distance, speed and stall follow it.
- The production bundle has no QA inventory code.
- A press counts by the button's resting box: the 2 px it moves lose none (`onButton`).
- A distance sign is drawn at its own height, or lower to clear the HUD with at least 0.3 m under its plate, or not at all.
- No colour literal in `src/` outside `palette.ts` and the `:root` block of `style.css`.
- Every tap button works while other fingers are down (`src/ui/press.ts`).
- Stored text is data: whatever it holds, the game opens with whole coins ≥ 0, at least the
  starter parts, no overlap and no more of a part on the grid than owned.
- Only the game's own key is read or written; storage that throws never stops the game.
- Tracks open in the order of `TRACKS`; open is derived from `best_m`, never stored. Ids are
  looked up in `TRACKS` or with `Object.hasOwn`.
- Computer cars never change the player's run: separate worlds, no shared state.
- Coins come only from runs; a purchase never takes them below 0. At most 99 of a part.
- A run pays at most 3 flips.
- A run on a track finished before it pays `replayPercent` of every rate, always whole coins; the first finish pays in full
  ([0019](decisions/0019-slower-coins.md)). Finished is derived from `best_m` (`isFinished`, which `isOpen` uses too), never stored.
- A tray slot of another page stays in the DOM, hidden.
- A run is credited and saved exactly once, in the frame its result appears, and the race never writes the garage's blueprint.
- Tilt torque is `airTiltTorque_nm` while no part is on the ground, else `tiltTorque_nm`.
  A car without motor, battery or wheel ignores tilt; an empty battery alone keeps it.
- Effects never change the sim: they read its views. At most 150 particles; the computer cars make none.
- The camera's dip never reaches `followHeight`.
- Far layers scroll slower than the ground, nearer ones faster; every sky and layer colour keeps
  3:1 to the part outlines (`tests/backdrop.test.ts`). The surface's upper edge is the sim's ground line.
- No frame loop runs once the results have counted up.
- No sim time passes while paused; one frame runs at most `PHYSICS.maxStepsPerFrame` steps.
- Races share no state; each has its own planck world. planck's global settings stay as shipped.
- Tunables, stats and prices only in `src/data/`; the shop's bars are derived from them, never typed in.
