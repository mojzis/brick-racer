---
title: The pinned Playwright asks for a Chromium that is not installed
tags: [dev, qa]
code: [playwright.config.ts, package.json]
status: open
---

**What happened:** in a cloud session `npm run e2e` failed every test with `Executable doesn't exist`: the
preinstalled Chromium belongs to another Playwright version, and downloading another is not allowed there.
A local, uncommitted config beside `playwright.config.ts` works: spread its default export, set
`use.launchOptions.executablePath` to `/opt/pw-browsers/chromium` and export `QA_URL` again.
With that browser `e2e/canyon.spec.ts` "the number on a distance sign stands in the middle of its plate"
fails on an unchanged `main` too, and passes in CI. CI's font is also a little wider: a layout that fits here by
less than a pixel fails there.
To see it here, set `font-family` in `src/style.css` to `DejaVu Sans` for one run of the layout tests.
**Cost:** half an hour, again in every new session.
**Idea for a fix:** read the path from an environment variable in `playwright.config.ts`.
