/** Parts breaking off, the crash second and the rocket button. */
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { QA_URL } from '../playwright.config';
import {
  blueprint,
  boxes,
  centre,
  control,
  distance,
  dragFor,
  expectApart,
  finger,
  gas,
  race,
  REF,
  result,
  results,
  run,
  RACE_SIZES,
  state,
  touch,
  value,
  type Drag,
  type Point,
  startRace,
  resizeFrozen,
} from './helpers';

/** Sheds its front brick after about 4 s. */
const SHEDS: typeof REF = [
  ['wheel-small', 8, 0],
  ['brick-2x1', 8, 1],
  ['brick-2x1', 10, 1],
  ['brick-2x1', 12, 1],
  ['motor-small', 8, 2],
  ['battery-small', 12, 2],
  ['seat', 11, 2],
];
/** Loses five parts and hits its head half a second later. */
const TUMBLES: typeof REF = [...SHEDS.slice(0, 6), ['seat', 12, 3]];
/** Loses motor and battery, and rolls to a stop. */
const STRANDED: typeof REF = [
  ['wheel-small', 10, 0],
  ['brick-2x1', 10, 1],
  ['brick-2x1', 12, 1],
  ['brick-2x1', 14, 1],
  ['motor-small', 14, 2],
  ['battery-small', 15, 2],
  ['seat', 10, 2],
  ['brick-2x1', 11, 2],
  ['brick-2x1', 10, 4],
  ['brick-2x1', 13, 3],
];

type Lost = Point & { index: number };

const lost = async (page: Page): Promise<Lost[]> =>
  JSON.parse((await page.locator('#stage').getAttribute('data-lost'))!);
const held = (page: Page) => page.locator('[data-control][data-on]');

async function hide(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

async function untilResults(page: Page): Promise<void> {
  for (let i = 0; i < 120 && !(await results(page).isVisible()); i++) await run(page, 500);
  await expect(results(page)).toBeVisible();
}

/** Back in the garage, the car is complete. */
async function expectWhole(page: Page, built: Awaited<ReturnType<typeof state>>): Promise<void> {
  await run(page, 600);
  await page.locator('#to-garage').click();
  expect(await state(page)).toEqual(built);
  await expect(page.locator('#stage')).not.toHaveAttribute('data-lost');
}

test('a loose brick falls behind, and is back in the garage', async ({ page, isMobile }) => {
  test.slow();
  const problems = await race(page, dragFor(isMobile), SHEDS);
  const built = await state(page);
  await page.keyboard.down('ArrowRight');
  await run(page, 3000);
  expect(await lost(page)).toEqual([]);
  await run(page, 2000);

  const away = async () => {
    const [brick] = await lost(page);
    const [x, y] = (await page.locator('#stage').getAttribute('data-car'))!.split(',').map(Number);
    return Math.hypot(brick!.x - x!, brick!.y - y!);
  };
  expect((await lost(page)).map((p) => p.index)).toEqual([3]);
  const before = await away();
  await run(page, 500);
  expect(await away()).toBeGreaterThan(before);

  await untilResults(page);
  await page.keyboard.up('ArrowRight');
  await expectWhole(page, built);
  expect(problems).toEqual([]);
});

/** Holds the gas into the crash of TUMBLES, up to the moment the controls drop. */
async function crash(page: Page, drag: Drag): Promise<string[]> {
  const problems = await race(page, drag, TUMBLES);
  await page.keyboard.down('ArrowRight');
  await expect(gas(page)).toHaveAttribute('data-on');
  for (let i = 0; i < 100 && (await held(page).count()) > 0; i++) await run(page, 100);
  await expect(held(page)).toHaveCount(0);
  return problems;
}

test('crash burst: the parts keep falling while the numbers stand', async ({ page, isMobile }) => {
  const problems = await crash(page, dragFor(isMobile));
  const before = await lost(page);
  const at = await distance(page);
  expect(before).toHaveLength(5);
  await page.keyboard.down('ArrowLeft');
  await run(page, 500);
  const after = await lost(page);
  const moved = after.map((p, i) => Math.hypot(p.x - before[i]!.x, p.y - before[i]!.y));
  expect(Math.max(...moved)).toBeGreaterThanOrEqual(15);
  expect(await distance(page)).toBe(at);
  await expect(held(page)).toHaveCount(0);

  await untilResults(page);
  await expect(results(page)).toHaveAttribute('data-end', 'head');
  expect(await result(page, 'distance')).toBe(at);
  expect(problems).toEqual([]);
});

test('crash burst: a pause in it keeps the controls off', async ({ page, isMobile }) => {
  const problems = await crash(page, dragFor(isMobile));
  await hide(page, true);
  const before = await lost(page);
  await run(page, 3000);
  expect(await lost(page)).toEqual(before);
  await hide(page, false);
  await page.keyboard.down('ArrowLeft');
  await expect(held(page)).toHaveCount(0);
  await run(page, 300);
  expect(await lost(page)).not.toEqual(before);
  await expect(page.locator('[data-screen="race"]')).toBeVisible();
  await untilResults(page);
  expect(problems).toEqual([]);
});

test('crash burst: back skips it and the run counts once', async ({ page, isMobile }) => {
  const problems = await crash(page, dragFor(isMobile));
  const at = await distance(page);
  await page.locator('#back').click();
  await expect(results(page)).toHaveAttribute('data-end', 'head');
  expect(await result(page, 'distance')).toBe(at);
  const total = await result(page, 'total');
  expect(total).toBe(await result(page, 'coins'));
  await run(page, 3000);
  expect(await result(page, 'total')).toBe(total);
  expect(problems).toEqual([]);
});

test('a car that loses its motor ends broken', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile), STRANDED);
  const built = await state(page);
  await page.keyboard.down('ArrowRight');
  await untilResults(page);
  await expect(results(page)).toHaveAttribute('data-end', 'broken');
  await expect(page.locator('#end-picture')).toHaveAttribute('aria-label', 'Broken');
  await expectWhole(page, built);
  expect(problems).toEqual([]);
});

const rocket = (page: Page) => page.locator(control('rocket'));
const fuel = (page: Page) => value(page, control('rocket'));

/** REF with a rocket at the front, on the QA build. */
function rocketRace(page: Page, drag: Drag, tier = 1): Promise<string[]> {
  const own = `brick-2x1:3,wheel-small:2,motor-small:1,battery-small:1,seat:1,rocket-t${tier}:1`;
  return race(page, drag, [...REF, [`rocket-t${tier}`, 15, 1]], `${QA_URL}?own=${own}`);
}

test('rocket burns while a finger holds it, beside gas and tilt', async ({ page, isMobile }) => {
  const problems = await rocketRace(page, dragFor(isMobile));
  const thumb = await finger(page, control('gas'), 1);
  const tilt = await finger(page, control('tilt-down'), 2);
  const button = await finger(page, control('rocket'), 3);
  await run(page, 500);
  await touch(page, 'Start', thumb);
  await touch(page, 'Start', thumb, tilt);
  await touch(page, 'Start', thumb, tilt, button);
  await expect(held(page)).toHaveCount(3);
  await run(page, 500);
  const burnt = await fuel(page);
  expect(burnt).toBeLessThan(0.8);
  await touch(page, 'End', button);
  await expect(rocket(page)).not.toHaveAttribute('data-on');
  await run(page, 500);
  expect(await fuel(page)).toBe(burnt);

  // A second finger on back, with the rocket held.
  const back = await finger(page, '#back', 4);
  await touch(page, 'Start', thumb, tilt, button);
  await touch(page, 'Start', thumb, tilt, button, back);
  await run(page, 40);
  await touch(page, 'End', back);
  await expect(results(page)).toHaveAttribute('data-end', 'quit');
  expect(problems).toEqual([]);
});

/** Pixels of the flame's own orange on the canvas; no part of this car has it. */
const flame = (page: Page) =>
  page.locator('#stage').evaluate((el) => {
    const canvas = el as HTMLCanvasElement;
    // A copy, so that reading doesn't make the browser warn about the stage.
    const copy = document.createElement('canvas');
    Object.assign(copy, { width: canvas.width, height: canvas.height });
    const ctx = copy.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(canvas, 0, 0);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === 0xf0 && data[i + 1] === 0x8a && data[i + 2] === 0x24) count++;
    }
    return count;
  });

test('rocket flame is gone behind the results after back', async ({ page, isMobile }, info) => {
  const problems = await rocketRace(page, dragFor(isMobile));
  await page.keyboard.down('ArrowUp');
  await run(page, 500);
  expect(await flame(page)).toBeGreaterThan(0);
  await page.locator('#back').click();
  await expect(results(page)).toHaveAttribute('data-end', 'quit');
  expect(await flame(page)).toBe(0);
  await page.screenshot({ path: info.outputPath('backdrop.png') });
  expect(problems).toEqual([]);
});

test('rocket by the up key pushes the car further', async ({ page, isMobile }) => {
  const problems = await rocketRace(page, dragFor(isMobile));
  const drive = async (withRocket: boolean) => {
    const thumb = await finger(page, control('gas'), 1);
    const tilt = await finger(page, control('tilt-down'), 2);
    await touch(page, 'Start', thumb);
    await touch(page, 'Start', thumb, tilt);
    if (withRocket) {
      await page.keyboard.down('ArrowUp');
      await expect(held(page)).toHaveCount(3);
    }
    await run(page, 1500);
    const at = await distance(page);
    if (withRocket) {
      expect(await fuel(page)).toBeLessThan(0.3);
      await page.keyboard.up('ArrowUp');
      await expect(rocket(page)).not.toHaveAttribute('data-on');
    }
    await touch(page, 'Cancel');
    await page.locator('#back').click();
    await run(page, 600);
    await page.locator('#to-garage').click();
    return at;
  };
  const without = await drive(false);
  await startRace(page);
  expect(await fuel(page)).toBe(1);
  expect(await drive(true)).toBeGreaterThan(without);
  expect(problems).toEqual([]);
});

test('rocket is let go by blur and pause, and dims when empty', async ({ page, isMobile }) => {
  const problems = await rocketRace(page, dragFor(isMobile));
  const [full] = await boxes(page, [control('rocket')]);
  const fill = rocket(page).locator('.fuel');
  const height = () => fill.evaluate((el) => getComputedStyle(el).height);
  const fullFill = await height();

  for (const letGo of [
    () => page.evaluate(() => void window.dispatchEvent(new Event('blur'))),
    () => hide(page, true).then(() => hide(page, false)),
  ]) {
    await page.keyboard.down('ArrowUp');
    await run(page, 300);
    await letGo();
    await expect(rocket(page)).not.toHaveAttribute('data-on');
    const left = await fuel(page);
    await run(page, 300);
    expect(await fuel(page)).toBe(left);
    await page.keyboard.up('ArrowUp');
  }

  await page.keyboard.down('ArrowUp');
  await run(page, 2000);
  expect(await fuel(page)).toBe(0);
  await expect(rocket(page)).toHaveCSS('opacity', '0.4');
  expect(await height()).not.toBe(fullFill);
  const [empty] = await boxes(page, [control('rocket')]);
  // The held button is drawn a little smaller.
  await page.keyboard.up('ArrowUp');
  const [released] = await boxes(page, [control('rocket')]);
  expect(released).toEqual(full);
  expect(empty!.width).toBeLessThanOrEqual(full!.width);
  expect(problems).toEqual([]);
});

test('rocket button fits, is big enough and keeps the gesture', async ({ page, isMobile }) => {
  const problems = await rocketRace(page, dragFor(isMobile));
  await expect(rocket(page)).toHaveCSS('touch-action', 'none');
  for (const { width, height, min } of RACE_SIZES) {
    await resizeFrozen(page, width, height);
    const all = await boxes(page, [
      control('rocket'),
      ...['tilt-up', 'tilt-down', 'brake', 'gas'].map(control),
      '#back',
      '[data-hud="distance"]',
      '[data-hud="battery"]',
    ]);
    expect(Math.min(all[0]!.width, all[0]!.height), `at ${width}`).toBeGreaterThanOrEqual(min);
    expectApart(all, width, height);
    const tiltUp = await centre(page, control('tilt-up'));
    expect(all[0]!.y + all[0]!.height).toBeLessThan(tiltUp.y);
  }
  expect(problems).toEqual([]);
});

test('rocket button is not there on a car without one', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile));
  await expect(rocket(page)).toBeHidden();
  await page.keyboard.down('ArrowUp');
  await expect(held(page)).toHaveCount(0);
  expect(await blueprint(page)).toHaveLength(REF.length);
  expect(problems).toEqual([]);
});

test('the QA inventory is in the QA build only', () => {
  const scripts = (dir: string) =>
    readdirSync(`${dir}/assets`)
      .filter((name) => name.endsWith('.js'))
      .map((name) => readFileSync(`${dir}/assets/${name}`, 'utf8'))
      .join('');
  expect(scripts('dist-qa')).toContain('qa-inventory');
  expect(scripts('dist')).not.toContain('qa-inventory');
});

/**
 * Separate spots in a tray picture: of the dots on a wheel's light hub (dark, near the
 * middle), or of the white dots on any other part.
 */
const trayDots = (page: Page, id: string) =>
  page.locator(`[data-tray="${id}"] canvas`).evaluate((el, wheel) => {
    const canvas = el as HTMLCanvasElement;
    const { width, height } = canvas;
    const { data } = canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, width, height);
    // The hub of a wheel is 11 of the picture's 40 px in radius.
    const hub = (height * 10.5) / 40;
    const open = new Set<number>();
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        const rgb = [data[4 * i]!, data[4 * i + 1]!, data[4 * i + 2]!];
        if (data[4 * i + 3]! < 200) continue;
        const near = Math.hypot(x + 0.5 - width / 2, y + 0.5 - height / 2) < hub;
        if (wheel ? near && rgb.every((c) => c < 60) : rgb.every((c) => c > 230)) open.add(i);
      }
    }
    let spots = 0;
    for (const first of open) {
      spots++;
      const spot = [first];
      open.delete(first);
      // The list grows while it is walked.
      for (const i of spot) {
        for (const next of [i - 1, i + 1, i - width, i + width]) {
          if (open.delete(next)) spot.push(next);
        }
      }
    }
    return spots;
  }, id.startsWith('wheel'));

for (const [kind, ids] of [
  ['wheel', ['wheel-small', 'wheel-t1', 'wheel-t2', 'wheel-t3']],
  ['bumper', ['bumper-t1', 'bumper-t2', 'bumper-t3']],
  ['motor', ['motor-small', 'motor-t1', 'motor-t2', 'motor-t3']],
  ['battery', ['battery-small', 'battery-t1', 'battery-t2', 'battery-t3']],
  ['spring', ['spring-t1', 'spring-t2', 'spring-t3']],
  ['wing', ['wing-t1', 'wing-t2', 'wing-t3']],
  ['rocket', ['rocket-t1', 'rocket-t2', 'rocket-t3']],
] as const) {
  test(`tier dots can be counted on every ${kind} in the tray`, async ({ page }, info) => {
    await page.goto(`${QA_URL}?own=${ids.map((id) => `${id}:2`).join(',')}`);
    const tiers = ids.length === 4 ? [0, 1, 2, 3] : [1, 2, 3];
    const seen: number[] = [];
    for (const id of ids) seen.push(await trayDots(page, id));
    await page.locator('#tray').screenshot({ path: info.outputPath('tray.png') });
    expect(seen).toEqual(tiers);
  });
}
