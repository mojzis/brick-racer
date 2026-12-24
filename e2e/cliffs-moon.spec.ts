/** R12: the cliffs open after the canyon and the moon after the cliffs, and a car that rolls back ends its run. */
import { expect, test, type Page } from '@playwright/test';
import { BATTERY_EMPTY_ICON, BROKEN_ICON, CRASH_ICON, FALL_ICON } from '../src/ui/icons';
import {
  carSave,
  centre,
  freeze,
  iconsApart,
  openSaved,
  result,
  results,
  run,
  startRace,
  storedSave,
  trackCard,
  value,
  waitForCards,
} from './helpers';

const STARTER: [string, string, string] = ['wheel-small', 'motor-small', 'battery-small'];
/** Good for the canyon; its motor is too weak for the big climb. */
const CANYON_CAR: [string, string, string] = ['wheel-t2', 'motor-t1', 'battery-t2'];
const screen = (page: Page, name: string) => page.locator(`[data-screen="${name}"]`);
const DONE = { meadow: 200, hills: 250, junkyard: 350 };

for (const [id, before, records, open] of [
  ['cliffs', '399.9 m of canyon', { ...DONE, canyon: 399.9 }, false],
  ['cliffs', '400 m of canyon', { ...DONE, canyon: 400 }, true],
  ['moon', '419.9 m of cliffs', { ...DONE, canyon: 400, cliffs: 419.9 }, false],
  ['moon', '420 m of cliffs', { ...DONE, canyon: 400, cliffs: 420 }, true],
] as const) {
  test(`R12 at ${before} the ${id} card is ${open ? 'open: a tap starts it' : 'locked'}`, async ({ page }) => {
    const text = carSave(STARTER, { best_m: records });
    const problems = await openSaved(page, text);
    await page.locator('#race').click();
    await waitForCards(page);
    const card = page.locator(trackCard(id));
    expect(await card.evaluate((el) => el.hasAttribute('data-locked'))).toBe(!open);
    await expect(card).toHaveAttribute('data-best-s', '');
    // By hand: Playwright waits for ever for a card that is disabled.
    const at = await centre(page, trackCard(id));
    await page.mouse.click(at.x, at.y);
    await expect(screen(page, open ? 'race' : 'tracks')).toBeVisible();
    await expect(screen(page, open ? 'tracks' : 'race')).toBeHidden();
    if (open) {
      await run(page, 100);
      await expect(page.locator('#stage')).toHaveAttribute('data-across', id === 'moon' ? '36.00' : '24.00');
    }
    // Nothing is written before a run ends.
    expect(await storedSave(page)).toEqual(JSON.parse(text));
    expect(problems).toEqual([]);
  });
}

/** Holds the gas on the cliffs until the run has ended and is saved; the results are still a second away. */
async function rollBack(page: Page): Promise<void> {
  const { coins } = await storedSave(page);
  await startRace(page, undefined, 'cliffs');
  await page.keyboard.down('ArrowRight');
  await run(page, 24_000);
  for (let i = 0; i < 60 && (await storedSave(page)).coins === coins; i++) await run(page, 200);
  await page.keyboard.up('ArrowRight');
  await expect(results(page)).toBeHidden();
}

test('R12 a car that rolls back down the big climb shows its own picture and is paid once', async ({ page }) => {
  test.setTimeout(120_000);
  const problems = await openSaved(page, carSave(CANYON_CAR, { best_m: { ...DONE, canyon: 400 } }));
  await rollBack(page);
  const { coins, best_m } = await storedSave(page);
  expect(best_m.cliffs).toBeGreaterThan(195);
  expect(best_m.cliffs).toBeLessThan(212);

  await run(page, 1200);
  await expect(results(page)).toHaveAttribute('data-end', 'slope');
  const picture = page.locator('#end-picture');
  await expect(picture).toHaveAttribute('aria-label', 'Rolled back');
  const others = [BATTERY_EMPTY_ICON, CRASH_ICON, BROKEN_ICON, FALL_ICON];
  for (const share of await iconsApart(page, [await picture.innerHTML(), ...others])) {
    expect(share).toBeGreaterThan(0.5);
  }
  expect(await result(page, 'coins')).toBe(coins);
  expect((await storedSave(page)).coins).toBe(coins);

  // Again, and away in the second before the results.
  await run(page, 600);
  await page.locator('#to-garage').click();
  await rollBack(page);
  await page.reload({ waitUntil: 'networkidle' });
  await freeze(page);
  expect(await value(page, '#to-shop')).toBe(2 * coins);
  expect((await storedSave(page)).best_m.cliffs).toBe(best_m.cliffs);
  expect(problems).toEqual([]);
});
