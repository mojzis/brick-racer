/** R18: dust, chips, landings, confetti, and C20: none of them under reduced motion. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { PALETTE } from '../src/render/palette';
import {
  car,
  carSave,
  distance,
  freeze,
  open,
  openSaved,
  REF,
  resizeFrozen,
  results,
  run,
  saveText,
  seed,
  startRace,
  storedSave,
} from './helpers';

/** Lands three times on meadow and finishes after 20.7 s. */
const UPGRADED = carSave(['wheel-t1', 'motor-t1', 'battery-small']);
/** With gas and rocket held it finishes meadow sooner. */
const ROCKETS = saveText(
  0,
  { 'wheel-t1': 2, 'motor-t2': 1, 'battery-t1': 1, 'rocket-t1': 1, 'rocket-t3': 3 },
  [
    ['wheel-t1', 1, 0], ['brick-2x1', 1, 1], ['brick-2x1', 3, 1], ['brick-2x1', 5, 1],
    ['motor-t2', 3, 0], ['battery-t1', 3, 2], ['seat', 0, 1], ['rocket-t3', 1, 2],
    ['rocket-t1', 6, 2], ['rocket-t3', 4, 0], ['rocket-t3', 5, 0], ['wheel-t1', 3, 3],
  ],
);
/** Loses five parts at once after 4.08 s. */
const TUMBLES = saveText(0, {}, [
  ['wheel-small', 1, 0], ['brick-2x1', 1, 1], ['brick-2x1', 3, 1], ['brick-2x1', 5, 1],
  ['motor-small', 1, 2], ['battery-small', 5, 2], ['seat', 5, 3],
]);
/** Hits its head after about 4.4 s. */
const TALL = saveText(0, {}, [
  ['brick-2x1', 2, 1], ['brick-2x1', 4, 1], ['brick-2x1', 4, 2], ['brick-2x1', 4, 3],
  ['wheel-small', 2, 0], ['wheel-small', 5, 0], ['battery-small', 3, 2], ['seat', 2, 2],
  ['motor-small', 4, 4],
]);

const stage = (page: Page) => page.locator('#stage');
const particles = async (page: Page) => Number(await stage(page).getAttribute('data-particles'));

/** Pixels on the stage in one of the confetti's own colours. */
const confetti = (page: Page) =>
  stage(page).evaluate((el, colours) => {
    const canvas = el as HTMLCanvasElement;
    // A copy, so that reading doesn't make the browser warn about the stage.
    const copy = document.createElement('canvas');
    Object.assign(copy, { width: canvas.width, height: canvas.height });
    const ctx = copy.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(canvas, 0, 0);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const wanted = new Set(colours.map((c) => Number.parseInt(c.slice(1), 16)));
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (wanted.has((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!)) count++;
    }
    return count;
  }, Object.values(PALETTE.confetti));

/** In a race with the gas held from its first step. */
async function drive(page: Page, save: string): Promise<string[]> {
  const problems = await openSaved(page, save);
  await startRace(page);
  await page.keyboard.down('ArrowRight');
  return problems;
}

/** Up to the first frame after the run ended by itself; the results come a second later. */
async function untilSettled(page: Page, from_ms: number): Promise<void> {
  await run(page, from_ms);
  for (let i = 0; i < 100 && (await storedSave(page)).coins === 0; i++) await run(page, 200);
  await expect(results(page)).toBeHidden();
  expect((await storedSave(page)).coins).toBeGreaterThan(0);
}

/** Counts the frames the page asks for from now on. */
const countFrames = (page: Page) =>
  page.evaluate(() => {
    const seen = window as unknown as { frames: number };
    seen.frames = 0;
    const ask = window.requestAnimationFrame;
    window.requestAnimationFrame = (then) => {
      seen.frames++;
      return ask.call(window, then);
    };
  });
const frames = (page: Page) => page.evaluate(() => (window as unknown as { frames: number }).frames);

test('R18 effects: a finish throws confetti, gone when the results open', async ({ page }) => {
  const problems = await drive(page, ROCKETS);
  await page.keyboard.down('ArrowUp');
  await run(page, 3000);
  expect(await confetti(page)).toBe(0);
  await untilSettled(page, 1000);
  expect(await particles(page)).toBeGreaterThan(50);
  expect(await particles(page)).toBeLessThanOrEqual(150);
  await run(page, 200);
  expect(await confetti(page)).toBeGreaterThan(100);

  await run(page, 1000);
  await expect(results(page)).toHaveAttribute('data-end', 'finish');
  await expect(stage(page)).not.toHaveAttribute('data-particles');
  expect(await confetti(page)).toBe(0);
  // Nor after the backdrop is drawn again.
  await resizeFrozen(page, 700, 350);
  expect(await confetti(page)).toBe(0);
  await expect(stage(page)).not.toHaveAttribute('data-particles');
  expect(problems).toEqual([]);
});

test('R18 effects: back during the confetti opens clean results at once', async ({ page }) => {
  const problems = await drive(page, ROCKETS);
  await page.keyboard.down('ArrowUp');
  await untilSettled(page, 4000);
  await run(page, 200);
  expect(await confetti(page)).toBeGreaterThan(0);
  await page.locator('#back').click();
  await expect(results(page)).toBeVisible();
  await expect(stage(page)).not.toHaveAttribute('data-particles');
  expect(await confetti(page)).toBe(0);
  expect(problems).toEqual([]);
});

test('R18 effects: neither a crash nor a quit has confetti', async ({ page }) => {
  const problems = await drive(page, TALL);
  await untilSettled(page, 4000);
  for (let i = 0; i < 8; i++) {
    await run(page, 100);
    expect(await confetti(page)).toBe(0);
  }
  await run(page, 400);
  await expect(results(page)).toHaveAttribute('data-end', 'head');
  await run(page, 600);
  await page.locator('#to-garage').click();
  await startRace(page);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.down('ArrowRight');
  await run(page, 1000);
  expect(await particles(page)).toBeGreaterThan(0);
  await page.locator('#back').click();
  await expect(results(page)).toHaveAttribute('data-end', 'quit');
  await expect(stage(page)).not.toHaveAttribute('data-particles');
  expect(await confetti(page)).toBe(0);
  expect(problems).toEqual([]);
});

test('R18 effects: nothing moves while the tab is hidden, and it goes on without a jump', async ({ page }) => {
  const problems = await drive(page, TUMBLES);
  const hide = (hidden: boolean) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await run(page, 4200);
  const flying = await particles(page);
  expect(flying).toBeGreaterThanOrEqual(15);
  const at = await car(page);
  await hide(true);
  await run(page, 1000);
  expect(await particles(page)).toBe(flying);
  expect(await car(page)).toEqual(at);
  await hide(false);
  await run(page, 40);
  // Chips live for 0.6 s and more: none is gone yet.
  expect(await particles(page)).toBeGreaterThanOrEqual(15);
  await run(page, 1200);
  expect(await particles(page)).toBeLessThan(15);
  expect(problems).toEqual([]);
});

test('R18 effects: a long stall brings no burst', async ({ page }) => {
  const problems = await drive(page, saveText(0, {}, REF));
  await run(page, 1500);
  const before = await particles(page);
  await page.clock.fastForward(60_000);
  await run(page, 20);
  expect(await particles(page)).toBeLessThanOrEqual(before + 10);
  expect(problems).toEqual([]);
});

test('R18 effects: another race starts clean, with one loop, and leaves none behind', async ({ page }) => {
  const problems = await drive(page, saveText(0, {}, REF));
  await countFrames(page);
  await run(page, 2000);
  expect(await particles(page)).toBeGreaterThan(0);
  const alone = await frames(page);
  await page.locator('#back').click();
  await run(page, 500);
  await page.locator('#to-garage').click();
  await page.keyboard.up('ArrowRight');
  await startRace(page);
  await run(page, 100);
  expect(await particles(page)).toBe(0);
  const from = await frames(page);
  await run(page, 2000);
  expect(await distance(page)).toBe(0);
  expect(Math.abs((await frames(page)) - from - alone)).toBeLessThanOrEqual(3);

  await page.locator('#back').click();
  await run(page, 600);
  const over = await frames(page);
  await run(page, 500);
  expect(await frames(page)).toBe(over);
  for (const name of ['data-particles', 'data-car', 'data-lost', 'data-rivals']) {
    await expect(stage(page)).not.toHaveAttribute(name);
  }
  expect(problems).toEqual([]);
});

test('R18 effects: reduced motion switched on mid-race lets nothing new start', async ({ page }) => {
  const problems = await drive(page, saveText(0, {}, REF));
  await run(page, 1500);
  expect(await particles(page)).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect
    .poll(() => page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches))
    .toBe(true);
  await run(page, 700);
  for (let i = 0; i < 10; i++) {
    await run(page, 100);
    expect(await particles(page)).toBe(0);
  }
  expect(await distance(page)).toBeGreaterThan(3);
  expect(problems).toEqual([]);
});

test('R18 effects: only the QA build measures its drawing', () => {
  const text = (dir: string) => {
    expect(existsSync(`${dir}/assets`), dir).toBe(true);
    const files = readdirSync(`${dir}/assets`).filter((name) => name.endsWith('.js'));
    expect(files.length).toBeGreaterThan(0);
    return files.map((name) => readFileSync(`${dir}/assets/${name}`, 'utf8')).join('\n');
  };
  expect(text('dist-qa')).toContain('race-draw');
  expect(text('dist')).not.toContain('race-draw');
});

interface Trip {
  /** Height of the car on the screen, every 20 ms around the first landing. */
  heights: number[];
  most: number;
  /** Particles right after the finish or the loss of parts. */
  after: number;
  /** What the coins say in the first frame of the results, and what they are. */
  text: string;
  coins: string;
  popped: string[];
  end: string;
  problems: string[];
}

/** From the start to the results in a window of its own, with or without reduced motion. */
async function trip(browser: Browser, page: Page, baseURL: string, save: string, calm: boolean): Promise<Trip> {
  const context = await browser.newContext({
    baseURL,
    viewport: page.viewportSize(),
    reducedMotion: calm ? 'reduce' : 'no-preference',
  });
  const on = await context.newPage();
  // Stopped at the same time of day: else the frames of two trips fall between other steps.
  const noon = new Date('2030-01-01T12:00:00Z').getTime();
  await on.clock.install({ time: noon });
  const problems = await open(on);
  await seed(on, save);
  await on.clock.pauseAt(noon + 600_000);
  await freeze(on);
  await on.evaluate(() => {
    const seen = window as unknown as { popped: string[] };
    seen.popped = [];
    document.addEventListener('animationstart', (e) => seen.popped.push((e.target as Element).id));
  });
  await startRace(on);
  await on.keyboard.down('ArrowRight');
  const heights: number[] = [];
  let most = 0;
  await run(on, 2500);
  for (let i = 0; i < 100; i++) {
    await run(on, 20);
    heights.push((await car(on)).y);
    most = Math.max(most, await particles(on));
  }
  let after = 0;
  // In 20 ms steps from just before the end, to see the first frame of the results.
  if (save === UPGRADED) await run(on, 16_000);
  else await on.locator('#back').click();
  for (let i = 0; i < 200 && !(await results(on).isVisible()); i++) {
    await run(on, 20);
    after = Math.max(after, await particles(on));
  }
  const coins = on.locator('[data-result="coins"]');
  const seen: Trip = {
    heights,
    most,
    after,
    text: (await coins.locator('.value').textContent())!,
    coins: (await coins.getAttribute('data-value'))!,
    popped: [],
    end: (await results(on).getAttribute('data-end'))!,
    problems,
  };
  // Animations don't follow the stopped clock: give one a real moment to start.
  await on.waitForTimeout(100);
  seen.popped = await on.evaluate(() => (window as unknown as { popped: string[] }).popped);
  await context.close();
  return seen;
}

test('C20 R18: reduced motion has no particles, dip, count or pop through a landing and a finish', async ({
  browser,
  page,
  baseURL,
}) => {
  test.setTimeout(150_000);
  const [calm, lively] = await Promise.all([
    trip(browser, page, baseURL!, UPGRADED, true),
    trip(browser, page, baseURL!, UPGRADED, false),
  ]);
  for (const { end, problems, coins } of [calm, lively]) {
    expect(end).toBe('finish');
    expect(problems).toEqual([]);
    expect(Number(coins)).toBeGreaterThan(200);
  }
  expect(calm.most + calm.after).toBe(0);
  expect(calm.text).toBe(`+${calm.coins}`);
  expect(calm.popped).toEqual([]);

  // The same without the setting shows them all.
  expect(lively.most).toBeGreaterThan(10);
  expect(lively.after).toBeGreaterThan(50);
  expect(lively.text).not.toBe(`+${lively.coins}`);
  // The two drive the same way: what is left between them is the dip, up on the screen.
  const quarter = (page.viewportSize()!.width / 24) * 0.25;
  const dips = calm.heights.map((y, i) => y - lively.heights[i]!);
  expect(Math.min(...dips)).toBeGreaterThanOrEqual(-0.11);
  expect(Math.max(...dips)).toBeGreaterThan(quarter * 0.4);
  expect(Math.max(...dips)).toBeLessThanOrEqual(quarter + 0.11);
  const dipping = dips.filter((d) => d > 0.11).length;
  expect(dipping * 20).toBeLessThanOrEqual(260);
});

test('C20 R18: reduced motion has no chips when parts break off', async ({ browser, page, baseURL }) => {
  test.setTimeout(150_000);
  const [calm, lively] = await Promise.all([
    trip(browser, page, baseURL!, TUMBLES, true),
    trip(browser, page, baseURL!, TUMBLES, false),
  ]);
  expect(calm.most).toBe(0);
  expect(lively.most).toBeGreaterThanOrEqual(15);
  expect(calm.heights).toEqual(lively.heights);
  for (const { end, problems } of [calm, lively]) {
    expect(end).toBe('head');
    expect(problems).toEqual([]);
  }
});
