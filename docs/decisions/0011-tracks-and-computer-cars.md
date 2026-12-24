---
title: "0011: Tracks and computer cars"
tags: [domain, ui]
code: [src/data/tracks.ts, src/data/computer-cars.ts, src/game/place.ts, src/game/progress.ts, src/ui/tracks-screen.ts, src/ui/computer-cars.ts]
status: accepted
date: 2026-12-23
---

**Context:** R8 and R11 of the [pitch](../pitches/v1.md) leave open how a track is chosen, when it
opens, how a place is decided and what it pays.

**Decision:**
- **Picker:** Race opens three cards; a tap on an open one starts. Cards ignore presses begun in
  the first 400 ms, as one lies under the Race button on a phone.
- **Unlock** is derived, not stored: a track is open when `best_m` of the one before is at least
  its `length_m`. Best time: finished, strictly faster runs only.
- **Ladder:** one upgrade per track; meadow 200 m, hills 250 m (tier-1 battery), junkyard 350 m
  (tier-2 battery, or tier-2 motor and wheels).
  Extended by [0016](0016-canyon-gaps-and-falls.md): canyon 400 m, picker for six cards;
  by [0017](0017-cliffs-moon-and-rolled-back.md): cliffs 420 m, moon 500 m.
- **Computer cars:** three builds per track, the bot drives. Off by default. Each car has its
  own planck world, so none can touch the player or another. Supersedes the shared world of the
  outline.
- **Place** is known when the player's run ends: 1 + cars that beat it. Finished beats not
  finished, then shorter time, then longer distance; a tie goes to the player. Any end counts.
- **Ends known early:** an unseen set of the same cars runs ahead during the race, in turns. At
  the player's end each runs only until its comparison is decided: its run is over, it is
  farther than an unfinished player, or it has used a finished player's time. Kept per track
  until the page closes. Nothing runs out of a race.
  The keeping per track is superseded by [0015](0015-each-ride-differs.md).
- **Bonus:** 100, 60, 30 coins for 1st to 3rd.
  Superseded by [0019](0019-slower-coins.md).

**Consequences:** no live place in the HUD, it would contradict the worked-out one. A run quit
early needs only a few steps at its end. New save fields `best_s` and `computerCars`, still
`version: 1`. → [architecture](../architecture.md).

**Alternatives:**
| option | why not |
|---|---|
| place by positions at the player's end | a car that crashes later, or is slower now but gets farther, ranks wrong |
| run all cars to the end when the player ends | freezes over a second on a slow device |
| precomputed ends in data | differ between engine builds: [node builds](../papercuts/node-builds-differ.md) |
| work ahead in the garage and picker | long tasks there, and a quick quit still waited over 1 s |
| Web Worker | more moving parts, and a fallback still needed |
