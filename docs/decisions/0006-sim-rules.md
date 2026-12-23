---
title: "0006: Car assembly and run rules"
tags: [physics, domain, architecture]
code: [src/sim/, src/data/]
status: accepted
date: 2026-12-23
---

**Context:** [0002](0002-physics-planck.md) picks planck.js; R2-R4 of the [pitch](../pitch.md)
leave open how a blueprint becomes bodies and when a run ends.

**Decision:**
- One body per part from the start, one weld on every touching pair of non-wheel parts.
  Breaking a brick later removes welds; no reassembly. Loops are stiffer than a tree.
- A wheel is a leaf: it must touch a non-wheel and never connects two parts.
- The seat is 1×2 cells: body below, head above. The head on the ground ends the run.
- A small idle drain is always on, so every run ends. An empty battery drags the wheels.
- The sim returns `SimResult` (physics only). `RunResult` is `SimResult` plus `place` and
  `coins`, added by the game.

**Consequences:** bodies and solver cost grow with parts (at most 96 cells). Welds are soft
under load: stiffness comes from solver iterations, checked by the weld sag test.
→ [architecture](../architecture.md).

**Alternatives:**
| option | why not |
|---|---|
| one body with many fixtures | breaking a brick means rebuilding the car mid-run |
| welds as a spanning tree | sags more; one lost weld drops half the car |
| no idle drain | a car left alone never ends its run |
