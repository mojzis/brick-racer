---
title: "0001: Static web game, Vite + TypeScript, GitHub Pages"
tags: [architecture, dev, ops]
code: [package.json]
status: accepted
date: 2026-12-23
---

**Context:** must run on a computer and a phone with nothing to install; the user's other
kids' games are static sites on GitHub Pages.

**Decision:** static site built with Vite and strict TypeScript, npm, Node 26 LTS.
Deployed from `main` to GitHub Pages by a workflow. No framework: screens are plain DOM
modules, the garage and race are canvas.

**Consequences:** no backend, so save is localStorage only. Small dependency list.
→ [architecture](../architecture.md): components table.

**Alternatives:**
| option | why not |
|---|---|
| Phaser / game engine | heavier, its physics (Matter/Arcade) lacks good wheel joints |
| React for screens | 5 simple screens don't need it |
