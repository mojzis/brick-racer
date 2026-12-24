---
title: "0019: Slower coins"
tags: [domain]
code: [src/data/economy.ts, src/game/coins.ts, src/game/progress.ts, src/ui/tracks-screen.ts, tests/pace.test.ts, tests/economy-bounds.ts]
status: accepted
date: 2026-12-24
---

**Context:** R15 of the [pitch](../pitch.md): about twice as many runs for each step of the ladder, and
the newest track should pay better than repeating an old one. This holds in
races without computer cars; with them there are two exceptions (consequences).

**Decision:** supersedes the coin rates of [0008](0008-race-and-coins.md), the 50 per flip of
[0010](0010-shop-save-and-flip-cap.md) (the cap of 3 stays) and the bonus of
[0011](0011-tracks-and-computer-cars.md). Prices stay.

| source | before | track not finished yet | track finished before |
|---|---|---|---|
| per full 10 m | 10 | 5 | 2 |
| per full second of air | 10 | 5 | 2 |
| per flip, at most 3 | 50 | 25 | 10 |
| finish | 100 | 50 | 20 |
| place 1 / 2 / 3 | 100 / 60 / 30 | 50 / 30 / 15 | 20 / 12 / 6 |

- **Finished before:** `best_m` before the run is at least the track's `length_m`, the rule that opens
  the next track. Not `best_s`: older saves can lack the time. An unknown track id is never finished.
- **The first finish pays in full.** Every later run on that track pays 40 %, also a crash or a quit.
- **Nothing new is stored.** Saved coins are kept; a save with finished tracks gets replay pay at once.
- **The track picker says so:** each open card has a pill in its picture, flag, `+50` or `+20`, coin
  (`finishPay`, which `coinsFor` uses too); locked cards have none. Without it a replay's pay looked like a bug.
  The flag is there because viewers of a pill without it only presumed that the coins are for the finish.
- **C6:** one starter run (60 or 65 coins) buys a bumper but no tier-1 motor (180); six buy that motor and both
  wheels, three don't.

**C14, the baseline:** `main` at `adcae40` has three tracks and no rides, so its rates are literals in
`tests/pace.test.ts`, applied to the same simulated runs. The kid plays the hardest open track without
computer cars and buys the next part of a fixed list. Runs from a new game, mean of two kids (bot,
rides 1 and 2); allowed ratio 1.5 to 2.5:

| step | before | now | ratio |
|---|---|---|---|
| tier-1 upgrade | 3 | 6 | 2.00 |
| meadow finished | 4 | 7 | 1.75 |
| hills finished | 5 | 8 | 1.60 |
| junkyard finished | 6 | 10 | 1.67 |
| canyon finished | 7 | 13 | 1.86 |
| cliffs finished | 8 | 18 | 2.25 |
| moon finished | 10.5 | 22 | 2.10 |

**Newest track against replays, without computer cars**, coins per run, mean of rides 1 and 2, after each part of that list:

| after part | best replay | newest track |
|---|---|---|
| 3 `wheel-t1` | 64 meadow | 110 hills |
| 4 `battery-t1` | 70 hills | 160 junkyard |
| 5 `battery-t2`, 6 `wheel-t2` | 90 junkyard | 117.5 canyon |
| 7 `wheel-t2` | 102 canyon | 110 cliffs |
| 8 `wheel-t2` | 102 canyon | 105 cliffs |
| 9 `motor-t2`, 10 `battery-t3` | 116 cliffs | 227.5 moon |
| 11 `wing-t2` | 101 canyon | 475 moon |

Both tables: distro build of Node 26.15.0. On the official 26.15.1 the moon differs: finished 10 -> 21.5 runs,
262.5 coins after part 9 and 322.5 after part 10; the canyon replay after part 11 pays 102. The bounds hold on
both ([why builds differ](../papercuts/node-builds-differ.md)).

**Consequences:** the second table holds for the bot in races without computer cars. With them, a junkyard replay in
1st place pays slightly more than a try on the cliffs after part 7 (112.0 against 110.0) and part 8 (106.0
against 105.8), bot, rides 1 to 6; the other steps hold. Accepted: the gaps are at most 2 coins and computer
cars are off by default. A kid who only holds the gas with the cliffs' reference
build earns about 92 on the moon and 116 for a cliffs replay; `wheel-t2`, `motor-t2` and `battery-t2` on two wheels
earn about 5 and 118. The step after part 8 has 3 coins to spare: a change of the cliffs or of a rate can
turn it. A new rate has to be whole at 40 %.
→ [architecture](../architecture.md).

**Alternatives:**
| option | why not |
|---|---|
| only the finish bonus goes on a replay | a junkyard replay pays 176, a canyon try 120 |
| 20 % replay pay | a kid stuck on the moon needs about 5 replays for the next wheel |
| the finish pay as a third item in the picker's record row | wraps on small windows and shrinks the picture to 48 px |
| higher prices | shop layout has no room for longer ones, and saved coins lose worth |
