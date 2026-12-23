import { devices, expect, test, type Page } from '@playwright/test';
import {
  blueprint,
  boxes,
  car,
  centre,
  control,
  distance,
  dragFor,
  expectApart,
  finger,
  gas,
  mouseDrag,
  race,
  REF,
  result,
  results,
  run,
  RACE_SIZES,
  state,
  touch,
  touchDrag,
  value,
  startRace,
  trackCard,
  waitForCards,
} from './helpers';

/** Top-heavy: with the gas held it hits its head after about 4.4 s, at 16.7 m. */
const TALL: typeof REF = [
  ['brick-2x1', 2, 1],
  ['brick-2x1', 4, 1],
  ['brick-2x1', 4, 2],
  ['brick-2x1', 4, 3],
  ['wheel-small', 2, 0],
  ['wheel-small', 5, 0],
  ['battery-small', 3, 2],
  ['seat', 2, 2],
  ['motor-small', 4, 4],
];

const CONTROLS = ['tilt-up', 'tilt-down', 'brake', 'gas'] as const;

/** Holds gas by the mouse or a finger until `release`. */
async function press(page: Page, name: string, isMobile: boolean): Promise<void> {
  const at = await centre(page, control(name));
  if (isMobile) {
    await touch(page, 'Start', at);
  } else {
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
  }
  await expect(page.locator(control(name))).toHaveAttribute('data-on');
}

test('race drives the starter car until the battery is empty', async ({ page, isMobile }) => {
  test.slow();
  const problems = await race(page, dragFor(isMobile));
  const viewport = page.viewportSize()!;
  await page.keyboard.down('ArrowRight');

  let samples = 0;
  while (await page.locator('[data-screen="race"]').isVisible()) {
    const at = await car(page);
    expect(at.x).toBeGreaterThan(0);
    expect(at.x).toBeLessThan(viewport.width);
    expect(at.y).toBeGreaterThan(0);
    expect(at.y).toBeLessThan(viewport.height);
    samples++;
    expect(samples, 'the run ends').toBeLessThan(200);
    await run(page, 1000);
  }

  expect(samples).toBeGreaterThanOrEqual(20);
  await expect(results(page)).toHaveAttribute('data-end', 'battery');
  expect(await result(page, 'distance')).toBeGreaterThanOrEqual(120);
  expect(await result(page, 'distance')).toBeLessThanOrEqual(140);
  expect(problems).toEqual([]);
});

test('race idle goes nowhere', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile));
  await run(page, 5000);
  expect(await distance(page)).toBe(0);
  expect(problems).toEqual([]);
});

test('race brake beats gas', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile));
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.down('ArrowRight');
  await run(page, 3000);
  expect(await distance(page)).toBe(0);
  await expect(gas(page)).toHaveAttribute('data-on');
  expect(problems).toEqual([]);
});

test('race keys hold and release each control', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile));
  for (const [key, name] of [
    ['ArrowRight', 'gas'],
    ['ArrowLeft', 'brake'],
    ['a', 'tilt-up'],
    ['d', 'tilt-down'],
  ] as const) {
    await page.keyboard.down(key);
    await expect(page.locator(control(name))).toHaveAttribute('data-on');
    await page.keyboard.up(key);
    await expect(page.locator(control(name))).not.toHaveAttribute('data-on');
  }
  await page.keyboard.down('Control');
  await page.keyboard.down('ArrowRight');
  await expect(gas(page)).not.toHaveAttribute('data-on');

  // The effect stops with the key: released, the car rolls to less than its speed.
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('Control');
  await page.keyboard.down('ArrowRight');
  await run(page, 3000);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.down('ArrowLeft');
  await run(page, 3000);
  const stopped = await distance(page);
  await page.keyboard.up('ArrowLeft');
  await run(page, 1000);
  expect(await distance(page)).toBeLessThanOrEqual(stopped + 1);
  expect(problems).toEqual([]);
});

test('two fingers hold gas and tilt at once', async ({ page }) => {
  const problems = await race(page, mouseDrag);
  const tilt = page.locator(control('tilt-up'));
  const first = { ...(await centre(page, control('gas'))), id: 1 };
  const second = { ...(await centre(page, control('tilt-up'))), id: 2 };
  const both = async () => {
    await touch(page, 'Start', first);
    await touch(page, 'Start', first, second);
    await expect(gas(page)).toHaveAttribute('data-on');
    await expect(tilt).toHaveAttribute('data-on');
  };

  await both();
  await touch(page, 'End', second);
  await expect(tilt).not.toHaveAttribute('data-on');
  await expect(gas(page)).toHaveAttribute('data-on');
  // The press stays with its button when the finger slides off.
  await touch(page, 'Move', { ...first, x: first.x - 200, y: first.y - 150 });
  await expect(gas(page)).toHaveAttribute('data-on');
  await touch(page, 'End', first);
  await expect(gas(page)).not.toHaveAttribute('data-on');

  await both();
  await touch(page, 'Cancel');
  await expect(gas(page)).not.toHaveAttribute('data-on');
  await expect(tilt).not.toHaveAttribute('data-on');
  expect(problems).toEqual([]);
});

test('race releases the controls on blur', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile));
  await press(page, 'gas', isMobile);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(gas(page)).not.toHaveAttribute('data-on');
  expect(problems).toEqual([]);
});

/** Gas held and the car under way. */
async function moving(page: Page, isMobile: boolean): Promise<void> {
  await press(page, 'gas', isMobile);
  await run(page, 3000);
  expect(await distance(page)).toBeGreaterThan(3);
}

/** Exact place of the car: screen position and whole metres. */
const where = async (page: Page) => ({ car: await car(page), distance: await distance(page) });

test('race pause: a long stall between frames does not jump', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile));
  await moving(page, isMobile);
  const before = await distance(page);
  await page.clock.fastForward(60_000);
  await run(page, 20);
  expect((await distance(page)) - before).toBeLessThan(2);
  expect(problems).toEqual([]);
});

test('race pause: nothing moves while the tab is hidden', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile));
  await moving(page, isMobile);
  const hide = (hidden: boolean) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => (hidden ? 'hidden' : 'visible'),
      });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);

  await hide(true);
  await expect(gas(page)).not.toHaveAttribute('data-on');
  const before = await where(page);
  await run(page, 5000);
  expect(await where(page)).toEqual(before);

  await hide(false);
  await run(page, 50);
  expect((await distance(page)) - before.distance).toBeLessThanOrEqual(1);
  // And it goes on by itself.
  await run(page, 2000);
  expect(await distance(page)).toBeGreaterThan(before.distance);
  expect(problems).toEqual([]);
});

test('race pause: nothing moves in portrait', async ({ browser, baseURL }) => {
  const { viewport, ...phone } = devices['Pixel 7'];
  const context = await browser.newContext({
    ...phone,
    viewport: { width: viewport.height, height: viewport.width },
    baseURL,
  });
  const page = await context.newPage();
  const problems = await race(page, touchDrag);
  await moving(page, true);
  const before = await distance(page);

  await page.setViewportSize(viewport);
  await expect(page.locator('#rotate')).toBeVisible();
  await expect(gas(page)).not.toHaveAttribute('data-on');
  await run(page, 5000);
  expect(await distance(page)).toBe(before);

  await page.setViewportSize({ width: viewport.height, height: viewport.width });
  await expect(page.locator('#rotate')).toBeHidden();
  await run(page, 50);
  await expect(gas(page)).not.toHaveAttribute('data-on');
  expect((await distance(page)) - before).toBeLessThanOrEqual(1);
  // And it goes on by itself. The media query reports the turn on a real frame, not a faked one.
  await expect
    .poll(async () => {
      await run(page, 500);
      return distance(page);
    })
    .toBeGreaterThan(before);
  expect(problems).toEqual([]);
  await context.close();
});

test('a resize mid-race keeps it sharp and running', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile));
  await moving(page, isMobile);
  const before = await distance(page);
  await page.setViewportSize({ width: 700, height: 350 });
  await expect(gas(page)).not.toHaveAttribute('data-on');
  await run(page, 1000);
  expect(await distance(page)).toBeGreaterThan(before);
  const blur = await page.locator('#stage').evaluate((c: HTMLCanvasElement) =>
    Math.abs(c.width - c.clientWidth * window.devicePixelRatio),
  );
  expect(blur).toBeLessThanOrEqual(1);
  expect(problems).toEqual([]);
});

test('results after a crash, then a run stopped at once', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile), TALL);
  const built = await state(page);
  await page.keyboard.down('ArrowRight');
  for (let i = 0; i < 20 && !(await results(page).isVisible()); i++) await run(page, 500);
  await page.keyboard.up('ArrowRight');

  await expect(results(page)).toHaveAttribute('data-end', 'head');
  await expect(page.locator('#stage')).not.toHaveAttribute('data-car');
  const best = await result(page, 'best');
  expect(best).toBeGreaterThan(10);
  expect(await result(page, 'distance')).toBe(best);
  expect(await result(page, 'coins')).toBe(10);
  expect(await result(page, 'total')).toBe(10);
  await expect(page.locator('#new-best')).toBeVisible();
  await expect(page.locator('#split [data-source]')).toHaveCount(1);

  await run(page, 500);
  await page.locator('#to-garage').click();
  expect(await state(page)).toEqual(built);
  await startRace(page);
  // A fresh car with a full battery and nothing held over.
  await expect(page.locator('[data-control][data-on]')).toHaveCount(0);
  expect(await distance(page)).toBe(0);
  expect(await value(page, '[data-hud="battery"]')).toBe(1);
  await page.locator('#back').click();

  await expect(results(page)).toHaveAttribute('data-end', 'quit');
  expect(await result(page, 'distance')).toBe(0);
  expect(await result(page, 'coins')).toBe(0);
  expect(await result(page, 'total')).toBe(10);
  expect(await result(page, 'best')).toBe(best);
  await expect(page.locator('#new-best')).toBeHidden();
  await expect(page.locator('#split [data-source]')).toHaveCount(0);
  expect(await blueprint(page)).toEqual(built.parts);
  expect(problems).toEqual([]);
});

test('results of a second run add up, with one loop at a time', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile));
  const drive = async (seconds: number) => {
    await page.keyboard.down('ArrowRight');
    await run(page, seconds * 1000);
    await page.keyboard.up('ArrowRight');
    const at = await distance(page);
    await page.locator('#back').click();
    return at;
  };
  const first = await drive(8);
  const won = await result(page, 'coins');
  expect(won).toBe(Math.floor(first / 10) * 10);
  await run(page, 500);
  await page.locator('#to-garage').click();
  await startRace(page);
  // A second loop would cover twice the ground.
  const second = await drive(4);
  expect(second).toBeLessThan(first);
  expect(await result(page, 'best')).toBe(first);
  expect(await result(page, 'total')).toBe(won + Math.floor(second / 10) * 10);
  expect(problems).toEqual([]);
});

test('results count a run once, and back skips the wait', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile), TALL);
  await page.keyboard.down('ArrowRight');
  // The crash comes after about 4.4 s; results wait 1 s more.
  await run(page, 4900);
  await expect(page.locator('[data-screen="race"]')).toBeVisible();
  // Twice before anything else can happen.
  await page.locator('#back').evaluate((back: HTMLButtonElement) => {
    back.click();
    back.click();
  });
  await expect(results(page)).toHaveAttribute('data-end', 'head');
  expect(await result(page, 'total')).toBe(10);
  await run(page, 3000);
  expect(await result(page, 'total')).toBe(10);
  expect(problems).toEqual([]);
});

test('results ignore an early press on the garage button', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile));
  const gasAt = await centre(page, control('gas'));
  await page.locator('#back').click();
  await expect(results(page)).toBeVisible();

  const button = page.locator('#to-garage');
  const box = (await button.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(64);
  const overGas =
    gasAt.x >= box.x && gasAt.x <= box.x + box.width && gasAt.y >= box.y && gasAt.y <= box.y + box.height;
  expect(overGas).toBe(false);
  await run(page, 300);
  await button.click({ force: true });
  await expect(results(page)).toBeVisible();
  await run(page, 300);
  await button.click();
  await expect(page.locator('[data-screen="garage"]')).toBeVisible();
  expect(problems).toEqual([]);
});

test('race controls fit and are big enough', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile));
  for (const { width, height, min } of RACE_SIZES) {
    await page.setViewportSize({ width, height });
    await run(page, 100);
    const all = await boxes(page, [
      ...CONTROLS.map(control),
      '#back',
      '[data-hud="distance"]',
      '[data-hud="battery"]',
    ]);
    for (const box of all.slice(0, 4)) {
      expect(Math.min(box.width, box.height), `${box.name} at ${width}`).toBeGreaterThanOrEqual(min);
    }
    expectApart(all, width, height);
  }

  // The results fit at the same sizes.
  await page.locator('#back').click();
  for (const { width, height } of RACE_SIZES) {
    await page.setViewportSize({ width, height });
    await run(page, 100);
    expectApart(await boxes(page, ['#card']), width, height);
  }
  expect(problems).toEqual([]);
});

// As in the garage: with nothing to scroll, only the computed style shows it.
test('race controls keep the gesture', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile));
  const actions = await page
    .locator('[data-control]')
    .evaluateAll((els) => els.map((el) => getComputedStyle(el).touchAction));
  expect(actions).toEqual(Array(5).fill('none'));
  // Green goes, red stops.
  for (const [name, colour] of [
    ['gas', 'rgb(11, 107, 43)'],
    ['brake', 'rgb(179, 0, 27)'],
  ] as const) {
    await expect(page.locator(`${control(name)} svg`)).toHaveCSS('fill', colour);
  }
  expect(problems).toEqual([]);
});

test('a second finger on back ends the run while gas is held', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile));
  const held = await finger(page, control('gas'), 1);
  const back = await finger(page, '#back', 2);
  await touch(page, 'Start', held);
  await run(page, 1500);
  await touch(page, 'Start', held, back);
  await run(page, 120);
  await touch(page, 'End', back);
  await expect(results(page)).toHaveAttribute('data-end', 'quit');
  const total = await result(page, 'total');
  expect(total).toBe(await result(page, 'coins'));
  await touch(page, 'End', held);
  await run(page, 2000);
  expect(await result(page, 'total')).toBe(total);
  expect(problems).toEqual([]);
});

test('back works when its finger was down before the gas', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile));
  const back = await finger(page, '#back', 1);
  const thumb = await finger(page, control('gas'), 2);
  await touch(page, 'Start', back);
  await touch(page, 'Start', back, thumb);
  await run(page, 40);
  await touch(page, 'End', back);
  await expect(results(page)).toHaveAttribute('data-end', 'quit');
  await touch(page, 'End', thumb);
  expect(problems).toEqual([]);
});

test('a second finger works the garage and race buttons while gas is held', async ({
  page,
  isMobile,
}) => {
  const problems = await race(page, dragFor(isMobile), TALL);
  const built = await state(page);
  const held = await finger(page, control('gas'), 1);
  await touch(page, 'Start', held);
  for (let i = 0; i < 20 && !(await results(page).isVisible()); i++) await run(page, 500);
  await expect(results(page)).toHaveAttribute('data-end', 'head');
  await run(page, 900);

  const tap = async (selector: string) => {
    const at = await finger(page, selector, 2);
    await touch(page, 'Start', held, at);
    await touch(page, 'End', at);
  };
  await tap('#to-garage');
  await expect(page.locator('[data-screen="garage"]')).toBeVisible();
  await run(page, 100);
  await expect(page.locator('[data-screen="garage"]')).toBeVisible();
  expect(await state(page)).toEqual(built);

  await startRace(page, tap);
  await expect(page.locator('[data-screen="race"]')).toBeVisible();
  await expect(page.locator('[data-control][data-on]')).toHaveCount(0);
  await touch(page, 'End', held);
  expect(problems).toEqual([]);
});

test('a finger put down during the guard does nothing', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile));
  await page.locator('#back').click();
  await expect(results(page)).toBeVisible();
  await run(page, 450);
  await expect(page.locator('#to-garage')).toBeDisabled();
  await touch(page, 'Start', await finger(page, '#to-garage', 1));
  await run(page, 100);
  await expect(page.locator('#to-garage')).toBeEnabled();
  await touch(page, 'End');
  await run(page, 100);
  await expect(results(page)).toBeVisible();
  expect(problems).toEqual([]);
});

test('a finger that slides off back does not end the run', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile));
  const at = await finger(page, '#back', 1);
  await touch(page, 'Start', at);
  await touch(page, 'Move', { ...at, x: at.x + 200, y: at.y + 100 });
  await touch(page, 'End');
  await run(page, 100);
  await expect(page.locator('[data-screen="race"]')).toBeVisible();
  expect(problems).toEqual([]);
});

test('one tap, click or Enter works each button once', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile));
  await page.evaluate(() => {
    const seen = window as unknown as { clicks: number };
    seen.clicks = 0;
    document.addEventListener('click', () => seen.clicks++, true);
  });
  const tap = async (selector: string) => {
    await touch(page, 'Start', await finger(page, selector, 1));
    await touch(page, 'End');
  };
  const screen = (name: string) => expect(page.locator(`[data-screen="${name}"]`)).toBeVisible();
  const around = async (act: (selector: string) => Promise<void>) => {
    await act('#back');
    await screen('results');
    await run(page, 600);
    await act('#to-garage');
    await screen('garage');
    await act('#race');
    await screen('tracks');
    await waitForCards(page);
    await act(trackCard('meadow'));
    await screen('race');
  };
  await around(tap);
  // No compatibility click follows a tap onto the screen that just opened.
  expect(await page.evaluate(() => (window as unknown as { clicks: number }).clicks)).toBe(0);
  await around((selector) => page.locator(selector).click());
  await around((selector) => page.locator(selector).press('Enter'));
  expect(problems).toEqual([]);
});
