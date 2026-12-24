/** R13: every pick of a track is another ride, and the ground on screen is the one driven on. */
import { expect, test, type Page } from '@playwright/test';
import { PALETTE } from '../src/render/palette';
import {
  carSave,
  distance,
  freeze,
  openSaved,
  REF,
  resizeFrozen,
  results,
  run,
  saveText,
  seed,
  startRace,
} from './helpers';

const stage = (page: Page) => page.locator('#stage');

test('R13 every pick gives a fresh seed, which holds until the results', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  await page.clock.install();
  // Not by `open`: that pins `Math.random`.
  await page.goto('./', { waitUntil: 'networkidle' });
  await seed(page, carSave(['wheel-t1', 'motor-t1', 'battery-t1'], { computerCars: true }));
  await freeze(page);

  const seeds: string[] = [];
  for (let pick = 0; pick < 3; pick++) {
    await startRace(page);
    await run(page, 500);
    const drawn = (await stage(page).getAttribute('data-seed'))!;
    expect(drawn).toMatch(/^\d+$/);
    expect(Number(drawn)).toBeLessThan(2 ** 32);
    seeds.push(drawn);

    await resizeFrozen(page, 900 + pick, 500);
    for (const hidden of [true, false]) {
      await page.evaluate((hidden) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
      await run(page, 200);
      await expect(stage(page)).toHaveAttribute('data-seed', drawn);
    }

    // Quit in the first second: the place is there, and the next pick follows at once.
    await page.locator('#back').click();
    await expect(results(page)).toBeVisible();
    await expect(page.locator('[data-result="place"]')).toHaveAttribute('data-value', '4');
    await expect(stage(page)).not.toHaveAttribute('data-seed');
    await run(page, 600);
    await page.locator('#to-garage').click();
  }
  expect(new Set(seeds).size).toBe(3);
  expect(problems).toEqual([]);
});

/**
 * How far each wheel's lowest point is over the drawn surface, CSS px: rear, front. The surface is
 * read beside the wheel, which hides it.
 */
const gaps = (page: Page): Promise<number[]> =>
  page.evaluate(
    ([rubber, turf]) => {
      const canvas = document.querySelector<HTMLCanvasElement>('#stage')!;
      const { width, height } = canvas;
      const copy = new OffscreenCanvas(width, height).getContext('2d')!;
      copy.drawImage(canvas, 0, 0);
      const { data } = copy.getImageData(0, 0, width, height);
      const at = (x: number, y: number) =>
        `#${[0, 1, 2].map((k) => data[4 * (y * width + x) + k]!.toString(16).padStart(2, '0')).join('')}`;
      /** The first column from `x` on that shows the surface: a sign's post covers it. */
      const surface = (x: number, step: 1 | -1): [x: number, y: number] => {
        for (; x >= 0 && x < width; x += step) {
          for (let y = 0; y < height; y++) if (at(x, y) === turf) return [x, y];
        }
        throw new Error('no ground');
      };

      const wheels: { left: number; right: number; x: number; y: number }[] = [];
      for (let x = 0; x < width; x++) {
        let lowest = -1;
        for (let y = height - 1; y >= 0 && lowest < 0; y--) if (rubber.includes(at(x, y))) lowest = y;
        if (lowest < 0) continue;
        const last = wheels.at(-1);
        if (!last || x - last.right > 5) wheels.push({ left: x, right: x, x, y: lowest });
        else {
          last.right = x;
          if (lowest > last.y) Object.assign(last, { x, y: lowest });
        }
      }
      return wheels.map(({ left, right, x, y }) => {
        const [from, a] = surface(left - 4, -1);
        const [to, b] = surface(right + 4, 1);
        return a + ((b - a) * (x - from)) / (to - from) - y;
      });
    },
    [Object.values(PALETTE.rubber) as string[], PALETTE.meadow.turf.light as string] as const,
  );

test('R13 the drawn ground lies under the wheels on a hill that this ride lifts', async ({ page }) => {
  const problems = await openSaved(page, saveText(0, {}, REF));
  // Seed 7 lifts the top at 36 m by 0.29 m: 15 px at this width.
  await page.evaluate(() => {
    Math.random = () => 7 / 2 ** 32;
  });
  await startRace(page);
  await expect(stage(page)).toHaveAttribute('data-seed', '7');
  await page.keyboard.down('ArrowRight');
  const looks: number[][] = [];
  for (let i = 0; i < 200 && (await distance(page)) < 38; i++) {
    await run(page, 100);
    if ((await distance(page)) < 30) continue;
    const both = await gaps(page);
    expect(both).toHaveLength(2);
    looks.push(both);
  }
  await page.keyboard.up('ArrowRight');
  expect(looks.length).toBeGreaterThanOrEqual(8);
  // The mean: a single look is up to 8 px off, by soft edges and the bumps between the two columns.
  for (const wheel of [0, 1]) {
    const mean = looks.reduce((sum, both) => sum + both[wheel]!, 0) / looks.length;
    expect(Math.abs(mean), `wheel ${wheel}: ${JSON.stringify(looks)}`).toBeLessThan(7);
  }
  expect(problems).toEqual([]);
});
