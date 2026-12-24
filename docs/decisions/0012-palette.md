---
title: "0012: One palette, mirrored in CSS"
tags: [ui, architecture]
code: [src/render/palette.ts, src/style.css, public/favicon.svg, tests/palette.test.ts]
status: accepted
date: 2026-12-23
---

**Context:** R18 of the [pitch](../pitch.md) wants 2 to 3 tones per colour from one place. Colours
were spread over seven files; canvas code, inline SVG, the style sheet and the favicon all need them.

**Decision:**
- `src/render/palette.ts` holds every colour. A shaded thing has `light`, `base`, `shade` and
  `line` (its outline).
- `style.css` repeats the ones it uses as custom properties in one `:root` block
  (`gold.base` → `--gold-base`) and has no other colour. The favicon repeats the brick's.
- `tests/palette.test.ts` fails on a differing or unused variable, and on a colour literal anywhere else in `src/`.

**Consequences:** changing a colour that CSS uses means two edits; the test names the second.
`public/apple-touch-icon.png` is rendered from the favicon by hand and isn't compared.
→ [architecture](../architecture.md).

**Alternatives:**
| option | why not |
|---|---|
| set the variables from TS at start | the page flashes unstyled first |
| generate the CSS block in the build | a build step for 30 lines |
| read the CSS variables from TS | canvas code and unit tests would need a DOM |
