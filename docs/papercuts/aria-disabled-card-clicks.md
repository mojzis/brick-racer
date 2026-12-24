---
title: Playwright waits forever for a button inside an aria-disabled card
tags: [qa, ui]
code: [e2e/shop.spec.ts, e2e/shop-info.spec.ts, src/ui/shop-screen.ts]
status: open
---

**What happened:** a dear shop card keeps `aria-disabled="true"`, its `.pick` button works. Playwright takes everything
inside an `aria-disabled` element as disabled, so `click()` and `tap()` on it wait until the timeout.
**Workaround:** press at coordinates, or by `el.click()` or the keyboard.
**Idea for a fix:** move the state off the card, e.g. to `data-refused`; screen readers may read the card as disabled too.
