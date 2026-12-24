/** R12: the canyon opens after the junkyard, its gaps are drawn as gaps, and a fall ends the run. */
import { expect, test, type Page } from '@playwright/test';
import { build as bundle } from 'vite';
import { CANYON, HILLS, type Track } from '../src/data/tracks';
import { PALETTE } from '../src/render/palette';
import { lookOf, type TrackLook } from '../src/render/track-look';
import { BROKEN_ICON, CRASH_ICON } from '../src/ui/icons';
import type * as Drawing from './drawing';
import {
  carSave,
  centre,
  distance,
  freeze,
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
const screen = (page: Page, name: string) => page.locator(`[data-screen="${name}"]`);
const records = (junkyard: number) => ({ best_m: { meadow: 200, hills: 250, junkyard } });

for (const [metres, open] of [[349.9, false], [350, true]] as const) {
  test(`R12 at ${metres} m of junkyard the canyon is ${open ? 'open: a tap starts it' : 'locked'}`, async ({ page }) => {
    const text = carSave(STARTER, records(metres));
    const problems = await openSaved(page, text);
    await page.locator('#race').click();
    await waitForCards(page);
    const card = page.locator(trackCard('canyon'));
    expect(await card.evaluate((el) => el.hasAttribute('data-locked'))).toBe(!open);
    // By hand: Playwright waits for ever for a card that is disabled.
    const at = await centre(page, trackCard('canyon'));
    await page.mouse.click(at.x, at.y);
    await expect(screen(page, open ? 'race' : 'tracks')).toBeVisible();
    await expect(screen(page, open ? 'tracks' : 'race')).toBeHidden();
    // Nothing is written before a run ends.
    expect(await storedSave(page)).toEqual(JSON.parse(text));
    expect(problems).toEqual([]);
  });
}

/** Holds the gas until the run has ended and is saved; the results are still a second away. */
async function driveIntoGap(page: Page): Promise<void> {
  await startRace(page, undefined, 'canyon');
  await page.keyboard.down('ArrowRight');
  for (let i = 0; i < 150 && !(await storedSave(page)).best_m.canyon; i++) await run(page, 100);
  await page.keyboard.up('ArrowRight');
  await expect(results(page)).toBeHidden();
}

/** The share of an icon's pixels that differ from those of another one, at the size of the results. */
const apart = (page: Page, icons: string[]) =>
  page.evaluate(async (icons) => {
    const drawn = await Promise.all(
      icons.map(async (icon) => {
        const image = new Image();
        const sized = icon.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"');
        image.src = `data:image/svg+xml,${encodeURIComponent(sized)}`;
        await image.decode();
        const ctx = new OffscreenCanvas(48, 48).getContext('2d')!;
        ctx.drawImage(image, 0, 0);
        return ctx.getImageData(0, 0, 48, 48).data;
      }),
    );
    const [first, ...others] = drawn;
    return others.map((other) => {
      let [differ, painted] = [0, 0];
      for (let i = 0; i < other.length; i += 4) {
        if (!first![i + 3] && !other[i + 3]) continue;
        painted++;
        if ([0, 1, 2, 3].some((k) => Math.abs(first![i + k]! - other[i + k]!) > 60)) differ++;
      }
      return differ / painted;
    });
  }, icons);

test('R12 a fall drops the car out of the picture, shows its own icon and pays once', async ({ page }) => {
  await page.setViewportSize({ width: 863, height: 360 });
  const problems = await openSaved(page, carSave(STARTER, records(350)));
  await driveIntoGap(page);
  const { coins, best_m } = await storedSave(page);
  expect(best_m.canyon).toBeGreaterThan(35);
  expect(best_m.canyon).toBeLessThan(38);
  expect(coins).toBe(30);

  // It drops on in the second before the results, while the rim stays in sight.
  const car = async () => Number((await page.locator('#stage').getAttribute('data-car'))!.split(',')[1]);
  const before = await car();
  await run(page, 500);
  expect(await car()).toBeGreaterThan(Math.max(before, 360) + 50);
  const dry = await page.locator('#stage').evaluate((el, colour) => {
    const { width, height } = el as HTMLCanvasElement;
    const ctx = new OffscreenCanvas(width, height).getContext('2d')!;
    ctx.drawImage(el as HTMLCanvasElement, 0, 0);
    const { data } = ctx.getImageData(0, 0, width, height);
    const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(colour.slice(at, at + 2), 16));
    let count = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] === r && data[i + 1] === g && data[i + 2] === b) count++;
    return count;
  }, PALETTE.canyon.turf.base as string);
  expect(dry).toBeGreaterThan(1000);

  await run(page, 600);
  await expect(results(page)).toHaveAttribute('data-end', 'fall');
  const picture = page.locator('#end-picture');
  await expect(picture).toHaveAttribute('aria-label', 'Fell in');
  for (const share of await apart(page, [await picture.innerHTML(), CRASH_ICON, BROKEN_ICON])) {
    expect(share).toBeGreaterThan(0.5);
  }
  expect(await result(page, 'coins')).toBe(30);
  await expect(page.locator('#split [data-source]')).toHaveCount(1);
  expect((await storedSave(page)).coins).toBe(30);

  // Again, and away before the results are there.
  await run(page, 600);
  await page.locator('#to-garage').click();
  await driveIntoGapAgain(page);
  await page.reload({ waitUntil: 'networkidle' });
  await freeze(page);
  expect(await value(page, '#to-shop')).toBe(60);
  await page.locator('#race').click();
  await waitForCards(page);
  await expect(page.locator(trackCard('canyon'))).toHaveAttribute('data-best-m', String(best_m.canyon));
  expect(problems).toEqual([]);
});

/** The record stands already, so only the coins tell that the run is saved. */
async function driveIntoGapAgain(page: Page): Promise<void> {
  const { coins } = await storedSave(page);
  await startRace(page, undefined, 'canyon');
  await page.keyboard.down('ArrowRight');
  for (let i = 0; i < 150 && (await storedSave(page)).coins === coins; i++) await run(page, 100);
  await page.keyboard.up('ArrowRight');
  expect(await distance(page)).toBeGreaterThan(35);
  await expect(results(page)).toBeHidden();
}

type Window_ = Window & {
  drawing: typeof Drawing;
  shot(track: Track, look: TrackLook, x_m: number, width: number, height: number): {
    data: Uint8ClampedArray;
    ground: Parameters<typeof Drawing.groundAt>[0];
    camera: Drawing.Camera;
  };
};

/** A blank page with `shot`: the pixels of `drawRace` with an empty car at `x_m`. */
async function openDrawing(page: Page): Promise<void> {
  const built = await bundle({
    configFile: false,
    logLevel: 'silent',
    build: { write: false, lib: { entry: 'e2e/drawing.ts', name: 'drawing', formats: ['iife'] } },
  });
  const [{ output }] = built as unknown as [{ output: [{ code: string }] }];
  await page.goto('about:blank');
  await page.addScriptTag({ content: `${output[0].code};window.drawing = drawing;` });
  await page.evaluate(() => {
    const { cameraAt, drawRace, groundAt, buildGround } = (window as unknown as Window_).drawing;
    (window as unknown as Window_).shot = (track, look, x_m, width, height) => {
      const ctx = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })!;
      const ground = buildGround(track);
      const camera = cameraAt(x_m, groundAt(ground, x_m) + 1, width, height);
      const { wall_height_m, length_m } = track;
      const course = { ground, look, wall_height_m, length_m, start_x_m: 0 };
      const nobody = { view: { parts: [] }, order: [] };
      drawRace(ctx as never, width, height, camera, course, nobody as never);
      return { data: ctx.getImageData(0, 0, width, height).data, ground, camera };
    };
  });
}

const SIZES = [[1280, 720], [863, 360]] as const;

test('R12 through every gap of the canyon only the backdrop shows, right up to both ledges', async ({ page }) => {
  await openDrawing(page);
  const look = lookOf('canyon');
  const solid = [...Object.values(look.turf), look.soil, look.deep, ...Object.values(look.pebble)];
  for (const [width, height] of SIZES) {
    for (const rim of CANYON.gaps!) {
      const far = CANYON.points.find(([x]) => x > rim)![0];
      const seen = await page.evaluate(
        ([track, look, rim, far, width, height]) => {
          const { shot, drawing } = window as unknown as Window_;
          const { data, ground, camera } = shot(track, look, rim, width, height);
          const at = (x: number, y: number) =>
            `#${[0, 1, 2].map((k) => data[4 * (y * width + x) + k]!.toString(16).padStart(2, '0')).join('')}`;
          const px = (x_m: number) => Math.round((x_m - camera.left_m) * camera.scale);
          const line = (x_m: number) => Math.floor((camera.top_m - drawing.groundAt(ground, x_m)) * camera.scale);
          const column = (x: number, from: number) =>
            Array.from({ length: height - from }, (_, i) => at(x, from + i));
          return {
            // From edge to edge of the gap, but for the soft pixels of its sides.
            inside: [px(rim) + 2, px((rim + far) / 2), px(far) - 3].map((x) => [...new Set(column(x, line(rim) - 3))]),
            beside: [rim - 0.5, far + 0.5].map((x_m) => [...new Set(column(px(x_m), line(x_m) - 3))]),
          };
        },
        [CANYON, look, rim, far, width, height] as const,
      );
      const note = `${rim} m at ${width}`;
      for (const colours of seen.inside) {
        expect(colours.filter((c) => solid.includes(c as never)), note).toEqual([]);
        expect(colours.length, note).toBeGreaterThan(0);
      }
      for (const colours of seen.beside) {
        for (const tone of [look.turf.light, look.turf.base, look.soil, look.deep]) expect(colours, note).toContain(tone);
      }
    }
  }
});

test('R12 no distance sign over a gap, and on the hills none behind the HUD of a phone', async ({ page }) => {
  await openDrawing(page);
  const [width, height] = [863, 360];
  /** White pixels, which only a sign has while the flag is far. */
  const white = (track: Track, x_m: number, area: readonly [number, number, number, number]) =>
    page.evaluate(
      ([track, look, x_m, width, height, [left, top, right, bottom]]) => {
        const { data } = (window as unknown as Window_).shot(track, look, x_m, width, height);
        let count = 0;
        for (let y = top; y < bottom; y++) {
          for (let x = left; x < right; x++) {
            const i = 4 * (y * width + x);
            if (data[i]! + data[i + 1]! + data[i + 2]! === 765) count++;
          }
        }
        return count;
      },
      [track, lookOf('hills'), x_m, width, height, area] as const,
    );

  // The camera at 18 m shows 10 to 34 m: the signs of 20 and 30 m, and 10 m half.
  const flat: Track = { ...HILLS, points: [[-3, 0], [18, 0], [22, 0], [300, 0]] };
  const around20: [number, number, number, number] = [300, 0, 430, height];
  expect(await white(flat, 18, around20)).toBeGreaterThan(200);
  expect(await white({ ...flat, gaps: [18] }, 18, around20)).toBe(0);

  const hud: [number, number, number, number] = [Math.floor(width / 2) - 62, 0, Math.ceil(width / 2) + 62, 76];
  let below = 0;
  for (let x_m = 14; x_m < 235; x_m += 3) {
    expect(await white(HILLS, x_m, hud), `${x_m} m`).toBe(0);
    below += await white(HILLS, x_m, [hud[0], 76, hud[2], height]);
  }
  expect(below).toBeGreaterThan(5000);
});
