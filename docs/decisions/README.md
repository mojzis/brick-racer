---
title: Decisions
tags: [meta]
code: []
---

One file per decision, `NNNN-slug.md`, format of the clauding ADR template: frontmatter
with `status` (proposed | accepted | superseded), `supersedes`, `superseded_by`, `date`;
then Context, Decision, Consequences, Alternatives. Newer wins. Never rewrite an accepted
one: supersede it and link both ways.

- [0001](0001-web-stack.md) static web game, Vite + TypeScript, GitHub Pages
- [0002](0002-physics-planck.md) planck.js for physics
- [0003](0003-product-scope.md) v1 product choices
- [0004](0004-testing.md) Vitest + Playwright
- [0005](0005-typescript-6-pin.md) TypeScript held at 6.0
- [0006](0006-sim-rules.md) car assembly and run rules
- [0007](0007-garage-rules.md) garage placement, loose parts, commit on drop
- [0008](0008-race-and-coins.md) race loop, quit counts, coin rates and prices, air tilt
- [0009](0009-breaking-and-special-parts.md) what breaks, shop parts in the sim, rocket, QA build
- [0010](0010-shop-save-and-flip-cap.md) shop, saved game, start over, tray pages, at most 3 flips paid
- [0011](0011-tracks-and-computer-cars.md) track picker and unlock, computer cars, place and bonus
- [0012](0012-palette.md) every colour in one palette module, mirrored in CSS
- [0013](0013-race-effects.md) race effects read off the views, 150 particles, frame time measured alone
- [0014](0014-bigger-grid-and-view.md) 24 x 12 grid, save field `grid`, zoom and pan, race camera per car
- [0015](0015-each-ride-differs.md) each ride moves declared features, seed drawn per pick, one ride for all cars
- [0016](0016-canyon-gaps-and-falls.md) canyon: gaps in the ground line, end `fall`, gravity per track, picker for six
- [0017](0017-cliffs-moon-and-rolled-back.md) cliffs and moon, end `slope` after rolling back 20 m, view per track
- [0018](0018-shop-captions.md) shop names, stat bars from the part data, dear cards can be looked at
- [0019](0019-slower-coins.md) coin rates halved, a finished track pays 40 % of them
- [0020](0020-birds-and-rockets-that-point-up.md) beach, volcano, islands; birds; rockets that point up, a button per direction
