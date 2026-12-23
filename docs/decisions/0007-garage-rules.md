---
title: "0007: Garage placement, loose parts and dragging"
tags: [ui, domain, architecture]
code: [src/game/, src/sim/loose-parts.ts, src/ui/]
status: accepted
date: 2026-12-23
---

**Context:** R1 and R2 of the [pitch](../pitches/v1.md) say a part must touch an existing part and
a placed part can be picked up again. They leave open what happens to what it held.

**Decision:**
- **Placement** is R1 literally: inside the grid, no overlap, shares an edge with any part
  (anywhere on an empty grid). Looser than [0006](0006-sim-rules.md): a part held only by a
  wheel may be placed, and is then loose.
- **Loose parts** stay where they are and are marked; Race is blocked until everything is
  joined. A group is joined non-wheels plus the wheels touching them. The main group has the
  most parts; then a seat; then the lowest, leftmost non-wheel. The rest is loose.
  `looseParts` is the only connectivity rule; `checkCar` uses it for `disconnected`.
- **Commit on drop.** The model doesn't change while dragging, so a cancelled drag
  (`pointercancel`, resize, rotation, leaving the screen) has nothing to undo.
- A new game has an empty grid; nothing is saved.

**Consequences:** every state the garage can reach is legal to show, and only `checkCar`
decides whether it may race. → [architecture](../architecture.md).

**Alternatives:**
| option | why not |
|---|---|
| refuse placements `checkCar` would reject | against R1; a kid can't see why a drop is refused |
| cut-off parts fly back to the tray | one grab destroys the build |
| update the model while dragging | every cancel path needs a rollback |
