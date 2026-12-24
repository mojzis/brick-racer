/** R9: starting over takes a full two seconds of holding. */
import { expect, test, type Page } from '@playwright/test';
import {
  centre,
  finger,
  freeze,
  openSaved,
  press,
  run,
  saveText,
  stored,
  touch,
} from './helpers';

const OLD = saveText(500, { 'wheel-t1': 1 }, [['brick-2x1', 2, 1]], { meadow: 50 });
const NEW = {
  version: 1,
  coins: 0,
  owned: { 'brick-2x1': 6, seat: 1, 'wheel-small': 2, 'motor-small': 1, 'battery-small': 1 },
  blueprint: { parts: [] },
  grid: { width: 24, height: 12 },
  best_m: {},
  best_s: {},
  computerCars: false,
};

const HOLD = '#start-over-hold';
const progress = async (page: Page) =>
  Number(await page.locator(HOLD).getAttribute('data-progress'));

async function ask(page: Page, isMobile: boolean): Promise<void> {
  await press(page, '#to-settings', isMobile);
  await press(page, '#start-over', isMobile);
  await expect(page.locator(HOLD)).toBeVisible();
}

interface Way {
  name: string;
  down(page: Page): Promise<void>;
  up(page: Page): Promise<void>;
}

const WAYS: Way[] = [
  {
    name: 'mouse',
    down: async (page) => {
      const at = await centre(page, HOLD);
      await page.mouse.move(at.x, at.y);
      await page.mouse.down();
    },
    up: (page) => page.mouse.up(),
  },
  {
    name: 'finger',
    down: async (page) => touch(page, 'Start', await centre(page, HOLD)),
    up: (page) => touch(page, 'End'),
  },
  ...['Enter', 'Space'].map(
    (key): Way => ({
      name: key,
      down: async (page) => {
        await page.locator(HOLD).focus();
        await page.keyboard.down(key);
      },
      up: (page) => page.keyboard.up(key),
    }),
  ),
];

/** The page reloaded: what was really kept. */
async function reloaded(page: Page): Promise<unknown> {
  await page.reload({ waitUntil: 'networkidle' });
  await freeze(page);
  return JSON.parse((await stored(page))!);
}

test('start over: let go at 1.9 s erases nothing, by mouse, finger and keys', async ({
  page,
  isMobile,
}) => {
  const problems = await openSaved(page, OLD);
  for (const way of WAYS) {
    await ask(page, isMobile);
    await way.down(page);
    await run(page, 500);
    const early = await progress(page);
    expect(early, way.name).toBeGreaterThan(0.1);
    await run(page, 1400);
    expect(await progress(page), way.name).toBeGreaterThan(early);
    await way.up(page);
    expect(await progress(page), way.name).toBe(0);
    await run(page, 1000);
    await expect(page.locator(HOLD)).toBeVisible();
    expect(await reloaded(page), way.name).toEqual(JSON.parse(OLD));
  }
  expect(problems).toEqual([]);
});

test('start over: held for 2.1 s gives a new game that survives a reload', async ({
  page,
  isMobile,
}) => {
  const problems = await openSaved(page, OLD);
  await page.evaluate(() => localStorage.setItem('another-game', 'kept'));
  for (const way of WAYS) {
    await page.evaluate((text) => localStorage.setItem('brick-racer:save', text), OLD);
    await reloaded(page);
    await ask(page, isMobile);
    await way.down(page);
    await run(page, 2100);
    await expect(page.locator('[data-screen="garage"]'), way.name).toBeVisible();
    await way.up(page);
    await expect(page.locator('#to-shop')).toHaveAttribute('data-value', '0');
    await expect(page.locator('[data-tray="wheel-t1"]')).toHaveCount(0);
    expect(await reloaded(page), way.name).toEqual(NEW);
    await expect(page.locator('#stage')).toHaveAttribute('data-blueprint', '[]');
  }
  expect(await page.evaluate(() => localStorage.getItem('another-game'))).toBe('kept');
  expect(problems).toEqual([]);
});

test('start over: an interrupted hold erases nothing', async ({ page, isMobile }) => {
  const problems = await openSaved(page, OLD);
  const size = page.viewportSize()!;
  const interruptions: [string, Way, () => Promise<unknown>][] = [
    ['blur', WAYS[0]!, () => page.evaluate(() => window.dispatchEvent(new Event('blur')))],
    [
      'hidden tab',
      WAYS[1]!,
      () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))),
    ],
    ['resize', WAYS[1]!, () => resize_(size.width - 60, size.height - 10)],
    ['slide off by mouse', WAYS[0]!, () => page.mouse.move(2, size.height - 2)],
    ['slide off by finger', WAYS[1]!, () => touch(page, 'Move', { x: 2, y: 200 })],
    ['touchCancel', WAYS[1]!, () => touch(page, 'Cancel')],
    ['focus gone', WAYS[2]!, () => page.locator(HOLD).blur()],
  ];
  // The clock is stopped, so no frames come by themselves to wait for.
  async function resize_(width: number, height: number) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => progress(page)).toBe(0);
  }

  await ask(page, isMobile);
  for (const [name, way, interrupt] of interruptions) {
    await way.down(page);
    await run(page, 1000);
    expect(await progress(page), name).toBeGreaterThan(0.3);
    await interrupt();
    expect(await progress(page), name).toBe(0);
    await run(page, 1500);
    expect(await progress(page), name).toBe(0);
    await expect(page.locator(HOLD), name).toBeVisible();
    expect(await stored(page), name).toBe(OLD);
    // Lifting what was interrupted; a cancelled finger is already gone.
    if (name !== 'touchCancel') await way.up(page);
  }
  expect(problems).toEqual([]);
});

test('start over: another finger neither helps nor hurts, and leaving erases nothing', async ({
  page,
  isMobile,
}) => {
  const problems = await openSaved(page, OLD);
  await ask(page, isMobile);
  const one = await finger(page, HOLD, 1);
  const two = { ...one, x: one.x + 20, id: 2 };

  // The first finger lifts: the second one, still there, does not carry the hold on.
  await touch(page, 'Start', one);
  await touch(page, 'Start', one, two);
  await run(page, 1000);
  await touch(page, 'End', one);
  expect(await progress(page)).toBe(0);
  await run(page, 1500);
  await touch(page, 'End', two);
  expect(await stored(page)).toBe(OLD);

  // Cancel, then back, each with another finger while the hold is under way.
  for (const selector of ['#start-over-cancel', '#settings-back']) {
    await touch(page, 'Start', one);
    await run(page, 1000);
    const at = await finger(page, selector, 2);
    await touch(page, 'Start', one, at);
    await touch(page, 'End', at);
    await run(page, 1500);
    await touch(page, 'End', one);
    expect(await stored(page), selector).toBe(OLD);
    if (selector === '#start-over-cancel') {
      await expect(page.locator(HOLD)).toBeHidden();
      await press(page, '#start-over', isMobile);
      expect(await progress(page)).toBe(0);
    }
  }
  await expect(page.locator('[data-screen="garage"]')).toBeVisible();
  await press(page, '#to-settings', isMobile);
  await expect(page.locator(HOLD)).toBeHidden();

  // A second finger beside a full hold changes nothing about it.
  await press(page, '#start-over', isMobile);
  await touch(page, 'Start', one);
  await run(page, 1000);
  await touch(page, 'Start', one, two);
  await touch(page, 'End', two);
  await run(page, 1100);
  await expect(page.locator('[data-screen="garage"]')).toBeVisible();
  await touch(page, 'End', one);
  expect(JSON.parse((await stored(page))!)).toEqual(NEW);
  expect(problems).toEqual([]);
});
