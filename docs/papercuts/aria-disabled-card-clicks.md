---
title: Playwright waits forever for a button inside an aria-disabled card
tags: [qa, ui]
code: [e2e/shop.spec.ts, e2e/shop-info.spec.ts, src/ui/shop-screen.ts]
status: fixed
---

**What happened:** a dear shop card had `aria-disabled="true"`, its `.pick` button worked. Playwright takes everything
inside an `aria-disabled` element as disabled, so `click()` and `tap()` on it wait until the timeout.
Chrome's accessibility tree calls the button disabled too.
**Cost:** presses at coordinates in the dear-card tests.
**Fix:** the state is `data-refused` on the card, and in words in the button's name.
[0018](../decisions/0018-shop-captions.md)
