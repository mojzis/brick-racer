---
title: Art direction
tags: [ui]
code: [src/render/, src/render/palette.ts, src/ui/icons.ts, src/style.css]
---

The look the game aims for, and what the art review judges against ([R18](pitch.md)).

**Feel:** a toy box on a sunny floor. Chunky, bright, a bit silly. Everything looks like it
could be picked up. Generic bricks of our own: never the LEGO name, logo, stud lettering or
set shapes.

**Rules**
| area | rule |
|---|---|
| light | one light from the top left everywhere: top face lighter, right and bottom edge darker, studs with a highlight and a shadow |
| outline | every part and icon has a darker outline of its own colour, ~1/16 of a cell, so it reads on any sky |
| colour | all colours from `src/render/palette.ts` ([0012](decisions/0012-palette.md)); parts keep their kind colours (bricks red, seat blue, motors purple, batteries green); 2 to 3 tones per colour (light, base, shade) |
| backdrop | per track: sky gradient, 2 to 3 parallax layers at different speeds, one landmark (sun, castle, crane, arch, cliff with a waterfall, planet, lighthouse, volcano, balloon) |
| ground | turf or surface strip on top, soil with a few pebbles, a darker band at the very bottom; through a gap the backdrop shows, its left side dark and its right side lit |
| icons | one style: rounded, 2 px stroke at 24 px, filled shapes in palette colours; no text in icons |
| buttons | chunky rounded, press moves them down 2 px and darkens them |
| motion | short and springy: 100 to 250 ms, ease-out; respect `prefers-reduced-motion` (no shake, no confetti) |

**Juice** (small effects that make it feel alive; each one cheap):
- dust puffs at wheels under gas, more when they spin;
- a brick that breaks off tumbles and bounces, with 3 to 6 chips;
- landing after a jump: a puff and a short camera dip;
- finish: flag, confetti;
- results: coins count up, a star pops on a new best;
- garage: a part snaps in with a tiny bounce; a refused drop wobbles.

**Budget:** at most 150 live particles; one race frame draws in ≤ 4 ms on the QA build under
Pixel 7 emulation. Art is drawn in code (canvas 2D, inline SVG). No bitmap assets, no new
dependencies, no fonts beyond the system font.

**Art review asks** (the artist role, [.orch/roles/artist.md](../.orch/roles/artist.md), uses them), per screen touched, at desktop and phone landscape:
1. Does it follow the rules above?
2. Can a kid tell every button and part apart without reading?
3. Is anything harder to see than before (contrast, size, clutter behind the car)?
4. Is it still fast and quick to respond?
Findings that only state taste are `low`; breaking a rule or hurting readability is `medium`
or `high`.
