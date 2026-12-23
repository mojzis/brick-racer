---
title: "0002: planck.js for physics"
tags: [physics, architecture]
code: [src/sim/]
status: accepted
date: 2026-12-23
---

**Context:** the fun is in cars that tip, bounce and lose bricks. Needs wheel joints with
motors and suspension, breakable welds, determinism.

**Decision:** planck.js (Box2D port, maintained, 1.x). Bricks are fixtures; a brick that
can break off is its own body on a weld joint, detached when the impulse passes a threshold.
Fixed step 1/60 s, constant iterations; render interpolates.
"Bricks are fixtures" is superseded by [0006](0006-sim-rules.md).

**Consequences:** car assembly from a blueprint is the core module and must be unit tested.
→ [architecture](../architecture.md): sim.

**Alternatives:**
| option | why not |
|---|---|
| Matter.js | no wheel/revolute motor with suspension; cars feel wrong |
| Rapier (WASM) | stronger, but bigger and async init; overkill in 2D |
| own physics | rabbit hole |
