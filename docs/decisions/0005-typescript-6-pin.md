---
title: "0005: TypeScript held at 6.0"
tags: [dev]
code: [package.json, .github/dependabot.yml]
status: accepted
date: 2026-12-23
---

**Context:** [0001](0001-web-stack.md) asks for strict TypeScript; [0004](0004-testing.md) lints with ESLint.
typescript-eslint 8.77.0 has the peer range `>=4.8.4 <6.1.0`, so TypeScript 7 (and 6.1)
breaks `npm ci`.

**Decision:** `typescript: ~6.0.3`. Dependabot ignores TypeScript major and minor updates.
Never `--force` or `--legacy-peer-deps`.

**Consequences:** lift when `npm view typescript-eslint peerDependencies` covers the newer
release: raise the range in `package.json` and remove the Dependabot `ignore` rule.

**Alternatives:**
| option | why not |
|---|---|
| TypeScript 7 without typed lint rules | no TypeScript linting |
| `--legacy-peer-deps` | unsupported pair, hides later conflicts |
