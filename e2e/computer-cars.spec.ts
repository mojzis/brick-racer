/** R11: the settings toggle and racing the computer cars. */
import { expect, test, type Page } from '@playwright/test';
import {
  carSave,
  finger,
  freeze,
  open,
  openSaved,
  press,
  results,
  run,
  startRace,
  storedSave,
  touch,
  value,
  driveToResults,
  type Point,
} from './helpers';

const TOGGLE = '#computer-cars';
const pressed = (page: Page) => page.locator(TOGGLE).getAttribute('aria-pressed');

async function settings(page: Page, isMobile: boolean): Promise<void> {
  await press(page, '#to-settings', isMobile);
  await expect(page.locator(TOGGLE)).toBeVisible();
}

async function reload(page: Page, isMobile: boolean): Promise<void> {
  await page.reload({ waitUntil: 'networkidle' });
  await settings(page, isMobile);
}

test('computer cars toggle: off at first, on and off by mouse, finger and Enter', async ({
  page,
  isMobile,
}) => {
  const problems = await open(page);
  await settings(page, isMobile);
  expect(await pressed(page)).toBe('false');
  const mark = page.locator(`${TOGGLE} .mark svg`);
  await expect(mark).toBeHidden();

  const ways = [
    () => page.locator(TOGGLE).click(),
    async () => {
      await touch(page, 'Start', await finger(page, TOGGLE, 1));
      await touch(page, 'End');
    },
    () => page.locator(TOGGLE).press('Enter'),
  ];
  for (const way of ways) {
    for (const on of ['true', 'false']) {
      await way();
      expect(await pressed(page)).toBe(on);
      await expect(mark).toBeVisible({ visible: on === 'true' });
      // At once: nothing else saves in between.
      await reload(page, isMobile);
      expect(await pressed(page)).toBe(on);
    }
  }
  expect(problems).toEqual([]);
});

test('computer cars toggle: start over turns it off', async ({ page, isMobile }) => {
  const problems = await openSaved(page, carSave(['wheel-t1', 'motor-t1', 'battery-t1']));
  await settings(page, isMobile);
  await press(page, TOGGLE, isMobile);
  await press(page, '#start-over', isMobile);
  await page.locator('#start-over-hold').focus();
  await page.keyboard.down('Enter');
  await run(page, 2100);
  await page.keyboard.up('Enter');
  await settings(page, isMobile);
  expect(await pressed(page)).toBe('false');
  expect((await storedSave(page)).computerCars).toBe(false);
  expect(problems).toEqual([]);
});

const rivals = async (page: Page): Promise<Point[]> =>
  JSON.parse((await page.locator('#stage').getAttribute('data-rivals'))!);

async function hide(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

/** Past the meadow, with the computer cars on. */
const onHills = { best_m: { meadow: 200 }, computerCars: true };

async function raceHills(page: Page, isMobile: boolean): Promise<void> {
  await startRace(page, (selector) => press(page, selector, isMobile), 'hills');
  await page.keyboard.down('ArrowRight');
}

const source = (page: Page, name: string) => page.locator(`#split [data-source="${name}"]`);

test('computer cars race: the fast car is 1st, and the others never jump', async ({
  page,
  isMobile,
}) => {
  test.setTimeout(150_000);
  const problems = await openSaved(page, carSave(['wheel-t2', 'motor-t2', 'battery-t1'], onHills));
  await raceHills(page, isMobile);
  await run(page, 100);
  const start = await rivals(page);
  expect(start).toHaveLength(3);
  await run(page, 5000);
  const apart = (await rivals(page)).map((r) => r.x).sort((a, b) => a - b);
  expect(apart[1]! - apart[0]!).toBeGreaterThan(10);
  expect(apart[2]! - apart[1]!).toBeGreaterThan(10);

  await hide(page, true);
  const paused = await rivals(page);
  await run(page, 1000);
  expect(await rivals(page)).toEqual(paused);
  await hide(page, false);
  // The pause let go of the key.
  await page.keyboard.up('ArrowRight');
  await page.keyboard.down('ArrowRight');

  await run(page, 10_000);
  // Across the end of the run: no car is ever 2 m from where it just was.
  const jump = (page.viewportSize()!.width / 24) * 2;
  let previous = await rivals(page);
  let ended = 0;
  for (let i = 0; i < 100 && ended < 8; i++) {
    await run(page, 50);
    const now = await rivals(page);
    now.forEach((r, car) => expect(Math.abs(r.x - previous[car]!.x)).toBeLessThan(jump));
    previous = now;
    if ((await storedSave(page)).coins > 0) ended++;
  }
  expect(ended).toBe(8);
  await page.keyboard.up('ArrowRight');
  await run(page, 1000);
  await expect(results(page)).toBeVisible();
  expect(await value(page, '[data-result="place"]')).toBe(1);
  await expect(source(page, 'place')).toHaveText('+100');
  await expect(page.locator('#stage')).not.toHaveAttribute('data-rivals');
  expect(problems).toEqual([]);
});

test('computer cars race: 2nd is paid once, also after a reload before the results', async ({
  page,
  isMobile,
}) => {
  test.setTimeout(150_000);
  const problems = await openSaved(page, carSave(['wheel-t1', 'motor-t1', 'battery-t1'], onHills));
  await raceHills(page, isMobile);
  await run(page, 23_000);
  for (let i = 0; i < 40 && (await storedSave(page)).coins === 0; i++) await run(page, 200);
  await page.keyboard.up('ArrowRight');
  await expect(results(page)).toBeHidden();
  const { coins, best_s } = await storedSave(page);
  // 250 m, the finish and 2nd place, and whole seconds of air time.
  expect(coins).toBeGreaterThanOrEqual(250 + 100 + 60);
  expect(coins).toBeLessThan(250 + 100 + 100);
  expect(best_s.hills).toBeGreaterThan(20);
  await page.reload({ waitUntil: 'networkidle' });
  await freeze(page);
  await run(page, 2000);
  await expect(page.locator('#to-shop')).toHaveAttribute('data-value', String(coins));
  expect((await storedSave(page)).coins).toBe(coins);
  expect(problems).toEqual([]);
});

test('computer cars race: a car that does not finish is 4th', async ({ page, isMobile }) => {
  test.setTimeout(150_000);
  const problems = await openSaved(page, carSave(['wheel-t1', 'motor-t1', 'battery-small'], onHills));
  await raceHills(page, isMobile);
  await page.keyboard.up('ArrowRight');
  await driveToResults(page);
  expect(await value(page, '[data-result="place"]')).toBe(4);
  await expect(source(page, 'place')).toHaveCount(0);
  await expect(page.locator('[data-result="time"]')).toBeHidden();
  await expect(page.locator('[data-result="best-time"]')).toBeHidden();
  expect(problems).toEqual([]);
});

test('computer cars off: no other cars, and the run is the same either way', async ({
  page,
  isMobile,
}) => {
  test.setTimeout(150_000);
  const save = (computerCars: boolean) =>
    carSave(['wheel-t1', 'motor-t1', 'battery-small'], { computerCars });
  const problems = await openSaved(page, save(false));
  const drive = async (on: boolean) => {
    await startRace(page, (selector) => press(page, selector, isMobile));
    // Held before the first frame, so that both runs get the same steps with gas.
    await page.keyboard.down('ArrowRight');
    await run(page, 100);
    await expect(page.locator('#stage[data-rivals]')).toHaveCount(on ? 1 : 0);
    await driveToResults(page);
    await expect(page.locator('[data-result="place"]')).toBeVisible({ visible: on });
    await expect(source(page, 'place')).toHaveCount(on ? 1 : 0);
    return {
      distance: await value(page, '[data-result="distance"]'),
      time: await value(page, '[data-result="time"]'),
      split: await page
        .locator('#split [data-source]:not([data-source="place"])')
        .allTextContents(),
    };
  };
  const without = await drive(false);
  await page.evaluate((text) => localStorage.setItem('brick-racer:save', text), save(true));
  await page.reload({ waitUntil: 'networkidle' });
  await freeze(page);
  expect(await drive(true)).toEqual(without);
  expect(problems).toEqual([]);
});
