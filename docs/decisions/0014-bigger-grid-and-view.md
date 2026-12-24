---
title: "0014: A 24 x 12 grid seen through three zoom steps, and a race camera as wide as the car needs"
tags: [ui, domain, architecture]
code: [src/data/grid.ts, src/game/save.ts, src/sim/assembly.ts, src/render/grid-geometry.ts, src/render/draw-garage.ts, src/ui/garage-screen.ts, src/ui/drag.ts, src/ui/wheel.ts, src/render/camera.ts, src/render/race-view.ts]
status: accepted
date: 2026-12-24
---

**Context:** R14 of the [pitch](../pitch.md): 24 x 12 cells instead of 12 x 8, on phones too, and
cars from old saves drive as before (C15, C16).

**Decision:**
- **Save:** a field `grid: { width: 24, height: 12 }`; `version` stays 1. Field absent = 12 x 8 save:
  parts are checked against 12 x 8, then moved together to the bottom middle. Field present, whatever
  its value = no move. Loading never writes; the first write of any kind stores car and field together.
- **Sim:** bodies are placed from the build's own lowest x and y. From the grid's corner, `UPGRADED`
  three rows up got other last bits and another result.
- **Three steps** with whole-pixel cells: *near* is the cell of the 12 x 8 grid, *far* shows all
  cells, *middle* is their geometric mean. Without animation.
- **Room of 0.65 cell** around the grid on all sides, for the far cell size, the edges of a pan and the
  opening view: `wheel-t3` hangs 0.6 out of its cell. It was 0.25, which cut big wheels flat. *Near*
  keeps the 0.25 of the 12 x 8 grid in its formula, so its cells stay as large as they were.
- **A floor** below the grid, a border, and a stronger line every 4 cells: zoomed in, they show where on
  the grid one is.
- The garage opens at the nearest step that holds the build and a free cell around it: on load, when
  shown from another screen, after a start over. A drop never moves the view.
- **The wish for a middle is kept** (`GridView`) on an axis the whole grid shows on, and through the
  buttons at the grid's edges: out and in again ends on the car, not on the middle of the grid.
- **Visible area:** the stage runs on under the tray and the zoom buttons. `#grid-view` is what
  counts: drawing is clipped to it, presses outside it do nothing, drops need the pointer in it (a
  placed part 4 px of wobble more).
- **Gestures:** a part drags, empty grid pans, two fingers on the stage step at every factor of 1.3
  (past the last step the distance they count from follows them, so turning back takes 1.3 too),
  the wheel once per notch or swipe. A second finger takes over from a part moved less than 8 px.
- **Race camera:** metres across the screen from the car's reach around its seat at the start, at
  least 24. Fixed for the race: far layers scroll by the scale and would jump.
  Extended by [0017](0017-cliffs-moon-and-rolled-back.md): a track can ask for more metres, or for room for a leaning car.
- The drawn ground goes on 100 m past the sim's, which ends on the screen of a big car.

**Consequences:** an older open page drops the field when it writes: the car is moved once more, and
parts past 12 x 8 are lost there. A big car that tips over may leave the screen partly. No limit on
parts: 143 of them, the full grid, take about 1 ms per sim step on a PC; no phone was measured.
→ [architecture](../architecture.md).

**Alternatives:**
| option | why not |
|---|---|
| save version 2 | an older page reads it as a new game and wipes it |
| free zoom | cells of broken pixels; kids lose the car |
| scrolling at the edges during a drag | easy to overshoot; zooming out does it |
| camera follows the car's size as it breaks | the backdrop would jump |
| 24 m for all | a 24-wide car is never whole on the screen |
