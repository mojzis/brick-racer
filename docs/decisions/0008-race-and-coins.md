---
title: "0008: Race loop, quitting and coins"
tags: [domain, ui, physics]
code: [src/data/economy.ts, src/game/, src/sim/race.ts, src/ui/race-screen.ts]
status: accepted
date: 2026-12-23
---

**Context:** R4 and R6 of the [pitch](../pitches/v1.md) leave open what leaving a race does, what a
run pays, how tilt feels and what happens when the game can't draw.

**Decision:**
- **Quit counts.** `#back` ends the run with `end: 'quit'`, a new end beside those of
  [0006](0006-sim-rules.md), and pays for the distance and stunts so far. The jump in
  progress never landed, so it pays nothing: quitting never pays more than driving on.
- **Coins**: 10 per full 10 m, 10 per full second of total air time, 50 per flip, 100 for
  finishing. Three starter runs buy the tier-1 motor and two tier-1 wheels (C6).
- **Prices** are per piece, keyed by part kind and tier (1 to 3), not by `PartId`: most of
  the parts don't exist yet. All coin numbers are in `src/data/economy.ts`.
- **Tilt** is 120 N·m while no part is on the ground and 20 N·m otherwise. No flip is
  expected on track 1 yet.
- **Pause** while the tab is hidden or the turn hint shows. A frame catches up at most 6
  steps and drops the rest: a slow device plays slower and never jumps.

The flip rate is superseded by [0010](0010-shop-save-and-flip-cap.md), all coin rates by [0019](0019-slower-coins.md).

**Consequences:** progress is in memory until saving exists. → [architecture](../architecture.md).

**Alternatives:**
| option | why not |
|---|---|
| quitting pays nothing | a kid who turns back loses a good run |
| one stronger tilt everywhere | at 60 N·m the top-heavy case C3 no longer holds |
| catch up all elapsed time | the car jumps, or crashes unseen, after a hidden tab |
