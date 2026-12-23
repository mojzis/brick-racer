/**
 * C19, and nothing else: it measures real time, so nothing may run beside it. The `frame-time`
 * project in `playwright.config.ts` runs it after all others; while working, use `--no-deps`.
 */
import { loadavg } from 'node:os';
import { expect, test } from '@playwright/test';
import { QA_URL } from '../playwright.config';
import { carSave, gas, open, seed, startRace } from './helpers';

test('C19 R18: drawing a race takes at most 4 ms a frame, with at most 150 particles', async ({ page }) => {
  // Without `?own=` the QA build reads the save.
  const problems = await open(page, QA_URL);
  await seed(page, carSave(['wheel-t2', 'motor-t2', 'battery-t1'], { computerCars: true }));
  await startRace(page);
  await page.keyboard.down('ArrowRight');
  await expect(gas(page)).toHaveAttribute('data-on');

  const seen = await page.evaluate(async () => {
    performance.clearMeasures('race-draw');
    const stage = document.querySelector<HTMLElement>('#stage')!;
    const counts: number[] = [];
    const until = performance.now() + 6000;
    while (performance.now() < until) {
      await new Promise((next) => setTimeout(next, 50));
      if (stage.dataset.particles !== undefined) counts.push(Number(stage.dataset.particles));
    }
    const times = performance.getEntriesByName('race-draw').map((entry) => entry.duration);
    return { counts, times };
  });

  const times = seen.times.sort((a, b) => a - b);
  const mean = times.reduce((sum, t) => sum + t, 0) / times.length;
  const report =
    `mean ${mean.toFixed(2)} ms, p95 ${times[Math.floor(times.length * 0.95)]?.toFixed(2)} ms, ` +
    `${times.length} frames, most particles ${Math.max(...seen.counts)}, load ${loadavg()[0]!.toFixed(1)}`;
  console.log(`C19: ${report}`);
  test.info().annotations.push({ type: 'race-draw', description: report });
  expect(times.length, report).toBeGreaterThanOrEqual(200);
  expect(mean, report).toBeLessThanOrEqual(4);
  expect(seen.counts.length).toBeGreaterThan(20);
  expect(Math.max(...seen.counts)).toBeGreaterThan(0);
  expect(Math.max(...seen.counts)).toBeLessThanOrEqual(150);
  expect(problems).toEqual([]);
});
