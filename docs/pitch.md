---
title: "Pitch: Brick Racer v1"
tags: [domain]
code: []
appetite: small, about 6 phases
---

**Problem.** A kid wants a game where you build a car from a pile of bricks, race it, win
points and buy parts to make it better. Existing games are either pure racing (the car is
fixed) or complex builders. We want the short, silly middle.

**Appetite.** Small: about 6 build phases. Done when a kid plays it on a computer and on a
phone and wants another round. Cut scope before stretching time.

**Loop.**

```mermaid
flowchart LR
  G[Garage: build on a grid] --> R[Race: side view, physics]
  R --> S[Results: coins for distance, finish, stunts, place]
  S --> P[Shop: buy parts]
  P --> G
```

## Requirements

- **R1 Garage.** Side-view build grid plus a tray of owned parts. Drag (mouse or finger)
  a part onto the grid; it snaps to the grid and must touch an existing part. A placed
  part can be picked up again. New game starts with: 6 plain bricks (2×1), 2 small wheels,
  1 small motor, 1 small battery, 1 seat with driver.
- **R2 Valid car.** "Race" is enabled only with a seat, at least one wheel, a motor and a
  battery, all connected. Otherwise the button shows an icon of what is missing.
- **R3 Physics from parts.** The race car is built from the blueprint: bricks are welded
  body pieces with mass, wheels are wheel joints with suspension, motors drive the wheels,
  battery capacity limits drive time. Heavier is slower; bigger wheels climb better;
  stronger motor = faster but drains the battery sooner. Fixed time step; tracks are
  seeded, so runs are reproducible.
- **R4 Race.** Side-view track with hills, ramps, bumps and gaps; camera follows the car.
  Controls: gas, brake, tilt. Keys: right/left arrows, A/D tilt. Phone: big touch buttons
  in landscape. The run ends when the driver's head hits the ground, the battery is empty
  and the car stops, or the finish is reached.
- **R5 Bricks break.** A hit above a threshold detaches the bricks it hits; they fall
  away. Lost bricks are back in the garage after the run. Bumpers never detach.
- **R6 Results.** Coins for distance (per 10 m), a finish bonus, small bonuses for air time
  and full flips. The results screen shows distance, best distance, coins won.
- **R7 Shop.** Buy parts with coins: bigger wheels, stronger motors, bigger batteries,
  springs, wing (less tipping), bumper (never breaks), rocket booster (short push, own
  fuel, its own button). 3 tiers, prices rise per tier. Bought parts go to the tray.
- **R8 Tracks.** 3 tracks: meadow, hills, junkyard. Each unlocks when the previous one is
  finished. Best distance and best time per track.
- **R9 Save.** Coins, owned parts, current blueprint and records survive a reload
  (localStorage). Settings has "start over".
- **R10 Kids and phones.** Playable without reading: icons and numbers; text in English.
  Works in a desktop browser and on a phone in landscape (touch targets ≥ 48 px). The
  phone in portrait shows a "turn your phone" hint.
- **R11 Computer cars, on/off.** A settings toggle, off by default, adds 3 computer cars:
  brick cars from a fixed set of builds per track, driven by a simple bot (gas, tilt to
  stay level). They don't collide with the player. With it on, results show your place
  and give a bonus for 1st to 3rd.

## Reference cases

These become QA oracles (`proposed` in [QA.md](../QA.md)); a scripted bot driver
(full gas, tilt to stay level) runs them headless.

| id | case | expect |
|---|---|---|
| C1 | starter car, track 1, bot driver | reaches ≥ 30 % of the track, does not finish |
| C2 | starter + tier-1 motor + tier-1 wheels, track 1 | finishes |
| C3 | motor stacked 4 cells above the wheels | tips over before 25 % of track 1 |
| C4 | same blueprint, same inputs, twice | identical `RunResult` |
| C5 | blueprint missing seat / wheel / motor / battery | cannot race; reason names the part |
| C6 | one C1 run | coins ≥ cheapest tier-1 part; < cheapest tier-3 part |
| C7 | computer cars on, starter car, track 1 | finishes behind all 3 |
| C8 | reload after a run | same coins, parts, blueprint, records |

## Rabbit holes

- 3D or free-form building: stay 2D side view on a grid.
- Hand-written physics: use planck.js joints ([0002](decisions/0002-physics-planck.md)).
- Balancing by feel: all stats and prices in one table, checked by C1, C2, C6, C7.
- Fancy art: flat coloured blocks with studs; polish later.
- Procedural tracks: 3 hand-made tracks from a point list with a seed for bumps.

## No-gos

No server or accounts, no multiplayer, no in-app purchases, no ads, no LEGO name, logo or
real set shapes, no level editor, no sound in v1 unless trivial.
