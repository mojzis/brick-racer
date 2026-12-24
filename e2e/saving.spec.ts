/** R9: the game is there again after closing the page, and bad storage never stops it. */
import { expect, test, type Page } from '@playwright/test';
import { QA_URL } from '../playwright.config';
import {
  add,
  blueprint,
  build,
  cell,
  counts,
  dragFor,
  freeze,
  open,
  openSaved,
  press,
  purchase,
  REF,
  result,
  results,
  run,
  saveText,
  seed,
  slot,
  STARTER,
  stored,
  value,
  startRace,
} from './helpers';

/** Races with the gas held for a while, ends the run and goes back to the garage. */
async function drive(page: Page, ms: number, isMobile: boolean): Promise<void> {
  await startRace(page, (selector) => press(page, selector, isMobile));
  await page.keyboard.down('ArrowRight');
  await run(page, ms);
  await page.keyboard.up('ArrowRight');
  await press(page, '#back', isMobile);
  await run(page, 600);
  await press(page, '#to-garage', isMobile);
}

const snapshot = async (page: Page) => ({
  coins: await value(page, '#to-shop'),
  counts: await counts(page),
  blueprint: await page.locator('#stage').getAttribute('data-blueprint'),
  loose: await page.locator('#stage').getAttribute('data-loose'),
});

test('C8: a reload brings back coins, parts, car and record', async ({ page, isMobile }) => {
  const drag = dragFor(isMobile);
  await page.clock.install();
  const problems = await open(page);
  await build(page, drag);
  await freeze(page);
  await startRace(page, (selector) => press(page, selector, isMobile));
  await page.keyboard.down('ArrowRight');
  await run(page, 10_000);
  await page.keyboard.up('ArrowRight');
  await press(page, '#back', isMobile);
  const best = await result(page, 'best');
  expect(best).toBeGreaterThan(20);
  await run(page, 600);
  await press(page, '#to-garage', isMobile);
  await press(page, '#to-shop', isMobile);
  await purchase(page, 'brick-2x1', isMobile);
  await press(page, '#shop-back', isMobile);
  // At once: a later change would save the purchase along with it.
  const bought = await snapshot(page);
  expect(bought.counts['brick-2x1']).toBe(4);
  await page.reload({ waitUntil: 'networkidle' });
  await freeze(page);
  expect(await snapshot(page)).toEqual(bought);
  // The middle brick back to the tray: what hung on it stays on the grid, loose.
  await drag(page, await cell(page, 11, 1), await slot(page, 'brick-2x1'));
  const before = await snapshot(page);
  expect(before.loose).not.toBe('[]');
  expect(before.counts['brick-2x1']).toBe(5);

  await page.reload({ waitUntil: 'networkidle' });
  await freeze(page);
  expect(await snapshot(page)).toEqual(before);

  await add(page, drag, 'brick-2x1', 11, 1);
  await startRace(page, (selector) => press(page, selector, isMobile));
  await press(page, '#back', isMobile);
  await expect(results(page)).toBeVisible();
  expect(await result(page, 'best')).toBe(best);
  expect(await result(page, 'total')).toBe(before.coins);
  expect(problems).toEqual([]);
});

for (const [name, text, money] of [
  ['text that is not JSON', '{"version":1,', 0],
  ['another version', saveText(50).replace('"version":1', '"version":99'), 0],
  ['coins below 0', saveText(-5), 0],
  ['an unknown part', saveText(30, { nope: 3 }, [['nope', 0, 0]]), 30],
] as const) {
  test(`broken storage: ${name} opens a playable garage`, async ({ page, isMobile }) => {
    const problems = await open(page);
    await seed(page, text);
    await expect(page.locator('[data-screen="garage"]')).toBeVisible();
    await expect(page.locator('#to-shop')).toHaveAttribute('data-value', String(money));
    expect(await counts(page)).toEqual(STARTER);
    expect(await blueprint(page)).toEqual([]);
    await build(page, dragFor(isMobile));
    await expect(page.locator('#race')).toBeEnabled();
    expect(problems).toEqual([]);
  });
}

for (const [name, sabotage] of [
  [
    'a full storage',
    () => {
      Storage.prototype.setItem = () => {
        throw new DOMException('full', 'QuotaExceededError');
      };
    },
  ],
  [
    'a storage that cannot be reached',
    () => {
      Object.defineProperty(window, 'localStorage', {
        get: () => {
          throw new DOMException('blocked', 'SecurityError');
        },
      });
    },
  ],
] as const) {
  test(`broken storage: with ${name}, build, race and buy work`, async ({ page, isMobile }) => {
    await page.addInitScript(sabotage);
    await page.clock.install();
    const problems = await open(page);
    await build(page, dragFor(isMobile));
    await freeze(page);
    await drive(page, 10_000, isMobile);
    const money = await value(page, '#to-shop');
    expect(money).toBeGreaterThanOrEqual(20);
    await press(page, '#to-shop', isMobile);
    await purchase(page, 'brick-2x1', isMobile);
    await press(page, '#shop-back', isMobile);
    await expect(page.locator('#to-shop')).toHaveAttribute('data-value', String(money - 20));
    expect((await counts(page))['brick-2x1']).toBe(4);
    expect(problems).toEqual([]);
  });
}

test('own parts skip saving: the QA address leaves the save alone', async ({ page, isMobile }) => {
  const drag = dragFor(isMobile);
  const text = saveText(70, { 'wing-t1': 1 });
  await page.clock.install();
  const problems = await open(page, QA_URL);
  await seed(page, text);
  const own = 'seat:1,wheel-small:2,brick-2x1:6,motor-small:1,battery-small:1,rocket-t1:1';
  await open(page, `${QA_URL}?own=${own}`);
  expect(await counts(page)).toEqual({ ...STARTER, 'rocket-t1': 1 });
  await expect(page.locator('#to-shop')).toHaveAttribute('data-value', '0');
  await build(page, drag);
  await freeze(page);
  await drive(page, 5000, isMobile);
  expect(await value(page, '#to-shop')).toBeGreaterThan(0);
  expect(await stored(page)).toBe(text);

  // Without the parts in the address the QA build is the game: it loads and it saves.
  await open(page, QA_URL);
  expect(await counts(page)).toEqual({ ...STARTER, 'wing-t1': 1 });
  await add(page, drag, 'wing-t1', 7, 0);
  expect(JSON.parse((await stored(page))!).blueprint.parts).toEqual([{ id: 'wing-t1', x: 7, y: 0 }]);

  // The real build has no such address.
  await open(page);
  await seed(page, text);
  await open(page, './?own=rocket-t1:5');
  expect(await counts(page)).toEqual({ ...STARTER, 'wing-t1': 1 });
  await expect(page.locator('#to-shop')).toHaveAttribute('data-value', '70');
  expect(problems).toEqual([]);
});

/** The starter car with the gas held: the battery is empty, the results are not up yet. */
async function emptyBattery(page: Page, isMobile: boolean): Promise<string[]> {
  const problems = await openSaved(page, saveText(5, {}, REF));
  await startRace(page, (selector) => press(page, selector, isMobile));
  await page.keyboard.down('ArrowRight');
  await run(page, 33_100);
  await expect(results(page)).toBeHidden();
  await expect(page.locator('[data-hud="battery"]')).toHaveAttribute('data-value', '0');
  return problems;
}

/** 5 coins from before and 130 for the run. */
async function expectCredited(page: Page): Promise<void> {
  const save = JSON.parse((await stored(page))!);
  expect(save.coins).toBe(135);
  expect(Math.floor(save.best_m.meadow)).toBe(130);
}

for (const [name, leave] of [
  ['a reload', async () => {}],
  [
    'a hidden tab and a reload',
    (page: Page) =>
      page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { get: () => true });
        document.dispatchEvent(new Event('visibilitychange'));
      }),
  ],
] as const) {
  test(`a finished run is kept through ${name} before the results`, async ({ page, isMobile }) => {
    const problems = await emptyBattery(page, isMobile);
    await leave(page);
    await page.reload({ waitUntil: 'networkidle' });
    await expectCredited(page);
    await expect(page.locator('#to-shop')).toHaveAttribute('data-value', '135');
    expect(problems).toEqual([]);
  });
}

for (const [name, finish] of [
  ['the wait is skipped', (page: Page, isMobile: boolean) => press(page, '#back', isMobile)],
  ['the wait elapses', (page: Page) => run(page, 1200)],
] as const) {
  test(`a finished run is kept once when ${name}`, async ({ page, isMobile }) => {
    const problems = await emptyBattery(page, isMobile);
    await finish(page, isMobile);
    await expect(results(page)).toBeVisible();
    expect(await result(page, 'coins')).toBe(130);
    expect(await result(page, 'total')).toBe(135);
    expect(await result(page, 'best')).toBe(130);
    await expect(page.locator('#new-best')).toBeVisible();
    await expectCredited(page);
    await page.reload({ waitUntil: 'networkidle' });
    await expectCredited(page);
    expect(problems).toEqual([]);
  });
}
