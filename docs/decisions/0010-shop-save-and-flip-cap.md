---
title: "0010: Shop, save and flip cap"
tags: [domain, ui]
code: [src/game/shop.ts, src/game/save.ts, src/game/coins.ts, src/data/economy.ts, src/ui/app.ts, src/ui/shop-screen.ts, src/ui/settings-screen.ts, src/ui/tray.ts]
status: accepted
date: 2026-12-23
---

**Context:** R6, R7, R9 and R10 of the [pitch](../pitches/v1.md) leave open what the shop sells and
how, what is kept between visits, and how a kid starts over. Holding tilt farms flips.

**Decision:**
- **Flips:** at most 3 per run are paid, 50 each. Supersedes the flip rate of
  [0008](0008-race-and-coins.md). `SimResult.flips` stays the true count.
  The 50 is superseded by [0019](0019-slower-coins.md); the cap stays.
- **Shop:** all 21 tiered parts from the start at the `PRICES` of their kind and tier, and plain
  bricks at 20. The seat and the `-small` parts are not sold. No selling back. 99 of a part at most.
- **Buying takes two taps.** The buy button ignores presses that began in the first 400 ms
  after it appeared or after a purchase, so a double tap or a second finger buys nothing extra.
- **Save:** one localStorage key, `brick-racer:save`, one JSON record with `version: 1`,
  written synchronously after each change of it, never on load.
- **Reading never fails:** anything unreadable is dropped field by field, and the starter parts
  are always there. Loose parts are restored as they were.
- **No storage** (blocked, full): the game goes on in memory, silently.
- **Two tabs:** the last write wins.
- **Start over:** a 2 s hold on a red button; any interruption starts from 0.
- **Tray:** pages of 6 kinds, 4 in a window under 350 px high; no arrows up to 6 kinds.
- **QA build** with `?own=` neither reads nor writes storage.

**Consequences:** a run can still pay over 500 coins (two rockets reach more distance, air and
the finish besides). A new field in the save needs no new `version`; an older page drops it when
it writes. Extended by [0018](0018-shop-captions.md) (what the first tap shows). → [architecture](../architecture.md).

**Alternatives:**
| option | why not |
|---|---|
| lower the price of a flip | honest flips are rare and should feel big |
| rebuild a saved car through the placement rules | they refuse loose parts, which [0007](0007-garage-rules.md) allows |
| a confirm dialog for start over | a kid taps through it |
| a scrolling tray | a scroll and a drag are the same gesture |
