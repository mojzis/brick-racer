/** R18: coins that count up and a star that pops, after everything is saved. */
import { expect, test, type Page } from '@playwright/test';
import {
  boxes,
  freeze,
  openSaved,
  REF,
  result,
  results,
  run,
  saveText,
  seed,
  startRace,
  storedSave,
} from './helpers';

/** Gas and rocket held: finishes the meadow with air time, a flip and a place. */
const STUNT = JSON.stringify({
  version: 1,
  coins: 98000,
  owned: { 'wheel-t1': 2, 'motor-t2': 1, 'battery-t1': 1, 'rocket-t1': 1, 'rocket-t3': 3 },
  blueprint: {
    parts: [
      ['wheel-t1', 1, 0], ['brick-2x1', 1, 1], ['brick-2x1', 3, 1], ['brick-2x1', 5, 1],
      ['motor-t2', 3, 0], ['battery-t1', 3, 2], ['seat', 0, 1], ['rocket-t3', 1, 2],
      ['rocket-t1', 6, 2], ['rocket-t3', 4, 0], ['rocket-t3', 5, 0], ['wheel-t1', 3, 3],
    ].map(([id, x, y]) => ({ id, x, y })),
  },
  best_m: {},
  computerCars: true,
});

const text = async (page: Page, name: string) =>
  (await page.locator(`[data-result="${name}"] .value`).textContent())!;
const shown = async (page: Page, name: string) => Number(await text(page, name));

/** Notes every star that starts to pop. */
const watchStars = (page: Page) =>
  page.evaluate(() => {
    const seen = window as unknown as { popped: string[] };
    seen.popped = [];
    document.addEventListener('animationstart', (e) =>
      seen.popped.push(`${(e.target as Element).id} ${e.animationName}`),
    );
  });
const popped = (page: Page) => page.evaluate(() => (window as unknown as { popped: string[] }).popped);

/** Drives `seconds` and stops: this frame is the first of the results. */
async function stopAfter(page: Page, seconds: number): Promise<void> {
  await page.keyboard.down('ArrowRight');
  await run(page, seconds * 1000);
  await page.keyboard.up('ArrowRight');
  await page.locator('#back').click();
  await expect(results(page)).toBeVisible();
}

test('R18 results: coins count up to numbers that are there at once, and the card stands still', async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 568, height: 320 });
  const problems = await openSaved(page, STUNT);
  await startRace(page);
  await page.keyboard.down('ArrowUp');
  await page.keyboard.down('ArrowRight');
  for (let i = 0; i < 200 && (await storedSave(page)).coins === 98000; i++) await run(page, 250);
  // The rest of the second in single frames, to meet the first of the results.
  for (let i = 0; i < 80 && !(await results(page).isVisible()); i++) await run(page, 16);
  const { coins } = await storedSave(page);
  const won = coins - 98000;
  expect(won).toBeGreaterThan(200);
  await expect(page.locator('#split [data-source]')).toHaveCount(5);

  const frame = async () => ({
    won: await shown(page, 'coins'),
    total: await shown(page, 'total'),
    split: await page.locator('#split').textContent(),
    boxes: await boxes(page, ['#card', '#to-garage', '[data-result="total"] .icon']),
    values: [await result(page, 'coins'), await result(page, 'total')],
    label: await page.locator('[data-result="coins"]').getAttribute('aria-label'),
  });
  const first = await frame();
  expect(first.won).toBeLessThan(won / 4);
  expect(first.total).toBe(98000 + first.won);
  expect(await text(page, 'coins')).toMatch(/^\+\d+$/);
  const all = [first];
  for (let i = 0; i < 10; i++) {
    await run(page, 50);
    all.push(await frame());
  }
  for (const [i, now] of all.entries()) {
    expect(now.values).toEqual([won, coins]);
    expect(now.label).toBe(`Coins won: ${won}`);
    expect(now.split).toBe(first.split);
    expect(now.boxes, `after ${i * 50} ms`).toEqual(first.boxes);
    expect(now.won).toBeGreaterThanOrEqual(all[Math.max(0, i - 1)]!.won);
    expect(now.total).toBe(98000 + now.won);
  }
  expect(new Set(all.map((now) => now.won)).size).toBeGreaterThan(5);
  expect(all.at(-1)!.won).toBe(won);
  await run(page, 20);
  await expect(page.locator('#to-garage')).toBeEnabled();
  expect(problems).toEqual([]);
});

test('R18 results: the card keeps its width when the total gets another digit', async ({ page }) => {
  // No star and short distances: the total is the widest number of its column.
  const problems = await openSaved(page, saveText(99_999, {}, REF, { meadow: 150 }));
  await startRace(page);
  await stopAfter(page, 5);
  expect(await text(page, 'total')).toHaveLength(5);
  const parts = ['#card', '#to-garage', '[data-result="coins"] .icon', '[data-result="total"] .icon'];
  const first = await boxes(page, parts);
  await run(page, 480);
  expect(await text(page, 'total')).toHaveLength(6);
  expect(await boxes(page, parts)).toEqual(first);
  expect(problems).toEqual([]);
});

test('R18 results: the star pops on a new best and only then', async ({ page }) => {
  const problems = await openSaved(page, saveText(0, {}, REF));
  await watchStars(page);
  await startRace(page);
  await stopAfter(page, 6);
  await expect.poll(() => popped(page)).toEqual(['new-best star-pop']);
  for (const star of ['#new-best', '#new-best-time']) {
    const style = await page.locator(star).evaluate((el) => {
      const { animationDuration, animationDelay, animationIterationCount } = getComputedStyle(el);
      return [parseFloat(animationDuration) + parseFloat(animationDelay), animationIterationCount];
    });
    expect(style[0]).toBeGreaterThan(0.05);
    expect(style[0]).toBeLessThanOrEqual(0.25);
    expect(style[1]).toBe('1');
  }

  // Not as far as before.
  await run(page, 520);
  await page.locator('#to-garage').click();
  await startRace(page);
  await stopAfter(page, 2);
  await expect(page.locator('#new-best')).toBeHidden();
  await page.waitForTimeout(100);
  expect(await popped(page)).toEqual(['new-best star-pop']);
  expect(problems).toEqual([]);
});

test('R18 results: a run without coins has nothing to count', async ({ page }) => {
  const problems = await openSaved(page, saveText(70, {}, REF));
  await startRace(page);
  await stopAfter(page, 0.1);
  for (let i = 0; i < 3; i++) {
    expect(await text(page, 'coins')).toBe('+0');
    expect(await text(page, 'total')).toBe('70');
    await run(page, 100);
  }
  expect(problems).toEqual([]);
});

test('R15 results: a finished track pays 2 per 10 m, one that is not pays 5', async ({ page }) => {
  // Finished in an older save: no time with it.
  const save = (best_m: Record<string, number>) => saveText(70, {}, REF, best_m);
  const problems = await openSaved(page, save({}));
  for (const [best_m, rate] of [[{}, 5], [{ meadow: 200 }, 2]] as const) {
    if (rate === 2) {
      await seed(page, save(best_m));
      await freeze(page);
    }
    await startRace(page);
    await stopAfter(page, 6);
    const tens = Math.floor((await result(page, 'distance')) / 10);
    expect(tens).toBeGreaterThanOrEqual(1);
    const paid = tens * rate;
    expect(await result(page, 'coins')).toBe(paid);
    await expect(page.locator('#split [data-source]')).toHaveText([`+${paid}`]);
    expect(await result(page, 'total')).toBe(70 + paid);
    expect((await storedSave(page)).coins).toBe(70 + paid);
  }
  expect(problems).toEqual([]);
});

test('R18 results: a reload in the first frame of the count keeps all coins, once', async ({ page }) => {
  const problems = await openSaved(page, saveText(5, {}, REF));
  await startRace(page);
  await stopAfter(page, 6);
  const won = await result(page, 'coins');
  expect(won).toBeGreaterThanOrEqual(10);
  expect(await shown(page, 'coins')).toBeLessThan(won);
  await page.reload({ waitUntil: 'networkidle' });
  expect((await storedSave(page)).coins).toBe(5 + won);
  await expect(page.locator('#to-shop')).toHaveAttribute('data-value', String(5 + won));
  expect(problems).toEqual([]);
});

test('R18 results: a reload during the confetti keeps the finished run, once', async ({ page }) => {
  const save = JSON.parse(STUNT);
  const problems = await openSaved(page, JSON.stringify({ ...save, computerCars: false }));
  await startRace(page);
  await page.keyboard.down('ArrowUp');
  await page.keyboard.down('ArrowRight');
  for (let i = 0; i < 200 && (await storedSave(page)).coins === 98000; i++) await run(page, 250);
  await expect(results(page)).toBeHidden();
  expect(Number(await page.locator('#stage').getAttribute('data-particles'))).toBeGreaterThan(30);
  const { coins, best_m } = await storedSave(page);
  expect(best_m.meadow).toBeGreaterThanOrEqual(200);
  await page.reload({ waitUntil: 'networkidle' });
  expect((await storedSave(page)).coins).toBe(coins);
  await expect(page.locator('#to-shop')).toHaveAttribute('data-value', String(coins));
  expect(problems).toEqual([]);
});
