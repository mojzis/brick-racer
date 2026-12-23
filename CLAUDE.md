@AGENTS.md

## This repo

Brick Racer: a browser game. Build a car from toy bricks, race it over a bumpy side-view
track, earn coins, buy better parts. Start at [docs/pitch.md](docs/pitch.md), then
[docs/README.md](docs/README.md). Checks: [QA.md](QA.md).

- Decisions live in `docs/decisions/` (not `docs/adr/`): the orch runner reads them there.
  Newer decisions win.
- Static site, no server. Stack in [0001](docs/decisions/0001-web-stack.md).
- Bricks are our own generic design: never use the LEGO name, logo or set shapes.
- Players are kids: icons and numbers over text. English only.
- Check every UI change in a browser at desktop width and at a phone in landscape
  (Playwright `devices['Pixel 7 landscape']`), with touch.

## Commands

Defined in `package.json`; keep this list true.

- `npm ci` — install
- `npm run dev` — local dev server
- `npm run check` — typecheck, lint, unit tests (the `fast` QA tier)
- `npm run e2e` — Playwright smoke tests (`-- --trace off` unless debugging); also builds the
  QA build in `dist-qa/`
- `npm run build` — static build to `dist/`

## CI

`.github/workflows/ci.yml` runs `npm ci && npm run check && npm run e2e` on push and PR;
`deploy.yml` builds and publishes `dist/` to GitHub Pages from `main`.
Use the newest version of every action: look each one up
(`gh api repos/<owner>/<repo>/releases/latest`) and check the tag exists
(`gh api repos/<owner>/<repo>/git/ref/tags/<tag>`) before writing it. Never copy versions
from memory or older workflows.
