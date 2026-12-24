---
title: "0018: Shop captions and stat bars"
tags: [ui, domain]
code: [src/game/part-stats.ts, src/ui/shop-info.ts, src/ui/shop-screen.ts, src/ui/names.ts, src/ui/icons.ts, e2e/shop-info.spec.ts]
status: accepted
date: 2026-12-24
---

**Context:** R16 of the [pitch](../pitch.md): a kid can't tell the parts in the shop apart. Extends
[0010](0010-shop-save-and-flip-cap.md) (two taps to buy).

**Decision:**
- **Name on every card.** On low and narrow cards (window up to 500 px high or wide) the buy button covers the lower
  part of the card, so there it carries the name.
- **First tap fills `#shop-info`** in the header: one icon and two bars per stat, the part above the best owned one
  of its kind (highest tier with a count above 0, built in or not), and one short line. It buys nothing.
- **Bars are derived from `PARTS`** (`statsOf`), as a share of the largest of the kind:

| kind | bars |
|---|---|
| wheel | speed (`radius_m`), weight |
| motor | speed (`topSpeed_rad_s`), power (`torque_nm`), battery use (`drain_w`) |
| battery | battery (`capacity_j`) |
| spring | softness (1 / `frequency_hz`², how far it sags) |
| wing | steadiness (`damping_nms`) |
| bumper | height (`h`), weight |
| rocket | power (`thrust_n`), burn time (`burn_s`) |
| brick | weight |

- **Weight** is relative to the heaviest wheel, bumper or brick. The other kinds weigh the same in every tier and show none.
- **No grip bar,** though the pitch names grip: all wheels share `PHYSICS.friction.wheel`, so it would be made up.
- **Colours:** green for what is better long, orange for costs (battery use, weight), grey for the best owned; each at least
  3:1 to the white track. The garage icon marks the row of the owned part;
  a tick was read as "selected".
- **Motion:** bars grow from 0 on a selection; after a purchase only the best-owned bars move, from the old best to the
  new. Numbers and labels are final at once, and so are the bars under reduced motion.
- **Dear cards can be looked at** (too dear, or 99 owned): selected with a blue border, no buy button. The state is
  `data-refused` on the card and "can't be bought now" in the name of its `.pick`, never `aria-disabled`: the button works.
  It goes down when pressed.

**Consequences:** a new stat needs an icon, a label and a share. The longest line has to fit 259 px at 13 px
bold (568 x 320 with safe-area insets), less with a wider system font. After a purchase that uses up the
coins the card stays selected. → [architecture](../architecture.md).

**Alternatives:**
| option | why not |
|---|---|
| panel on or over the card | 55 px wide on a small phone, and it would cover other cards |
| numbers instead of bars | kids compare lengths sooner than N·m and W |
| dear cards stay dead | what to save for is what a kid wants to know |
