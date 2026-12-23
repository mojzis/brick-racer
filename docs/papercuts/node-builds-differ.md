---
title: Two builds of one Node version run the sim differently
tags: [physics, qa, dev]
code: [tests/breaking.test.ts]
status: open
---

**What happened:** `npm run check` passed on the distro Node and failed in CI on the official
build of the same version: `Math.sin`, `cos` and `atan2` differ in the last bits, and `LOW` on
bump seed 4 takes a hit right at the break threshold.
**Cost:** a red CI run after a green local one.
**Idea for a fix:** no test may sit on the edge of a threshold; run `check` with the official
build (`PATH=<node>/bin:$PATH`) after sim changes.
