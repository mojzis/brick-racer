---
title: A second vite preview refuses to start
tags: [dev, qa]
code: [playwright.config.ts]
status: fixed
---

**What happened:** Vite locks one preview per project, so the QA web server died while the
production one ran.
**Cost:** one red e2e run.
**Fix:** `--bypass-lock` on the second server.
