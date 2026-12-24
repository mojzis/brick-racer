/** R12: the canyon opens after the junkyard, its gaps are drawn as gaps, and a fall ends the run. */
import { expect, test, type Page } from '@playwright/test';
import { build as bundle } from 'vite';
import { CANYON, HILLS, type Track } from '../src/data/tracks';
import { PALETTE } from '../src/render/palette';
import { lookOf, type TrackLook } from '../src/render/track-look';
import { BROKEN_ICON, CRASH_ICON, FALL_ICON } from '../src/ui/icons';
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
  await run(page, 700);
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

/** Colour of one pixel, in the page. */
const PIXEL = `(shot, width, x, y) => [0, 1, 2].map((k) => shot.data[4 * (y * width + x) + k])`;
type Pixel = (shot: { data: Uint8ClampedArray }, width: number, x: number, y: number) => number[];
const hex = (rgb: number[]) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;

test('R12 a gap fades to pale haze towards the bottom, in steps too small to see', async ({ page }) => {
  await openDrawing(page);
  const look = lookOf('canyon');
  for (const [width, height] of SIZES) {
    const column = await page.evaluate(
      ([track, look, width, height, pixel]) => {
        const shot = (window as unknown as Window_).shot(track, look, 33, width, height);
        const at = eval(pixel) as Pixel;
        const x = Math.round((37.2 - shot.camera.left_m) * shot.camera.scale);
        const from = Math.ceil(height * 0.66) + 1;
        return Array.from({ length: height - from }, (_, i) => at(shot, width, x, from + i));
      },
      [CANYON, look, width, height, PIXEL] as const,
    );
    expect(hex(column[0]!)).toBe(look.layers.at(-1)!.base);
    expect(hex(column.at(-1)!)).toBe(look.haze);
    const steps = column.slice(1).map((rgb, i) => rgb.map((v, k) => v - column[i]![k]!));
    expect(Math.min(...steps.flat())).toBeGreaterThanOrEqual(0);
    expect(Math.max(...steps.flat())).toBeLessThanOrEqual(8);
  }
});

test('R12 a cliff keeps its lit edge while it leaves the screen, and only a cliff has one', async ({ page }) => {
  await openDrawing(page);
  const look = lookOf('canyon');
  /** Column 1 of the screen, 0.55 m under the surface, with its left edge at `left_m`. */
  const edge = async (left_m: number) =>
    hex(
      await page.evaluate(
        ([track, look, left_m, pixel]) => {
          const { shot, drawing } = window as unknown as Window_;
          const [width, height] = [1280, 720];
          const ahead_m = 50 - drawing.cameraAt(50, 0, width, height).left_m;
          const drawn = shot(track, look, left_m + ahead_m, width, height);
          const { camera, ground } = drawn;
          const y = (camera.top_m - drawing.groundAt(ground, camera.left_m) + 0.55) * camera.scale;
          return (eval(pixel) as Pixel)(drawn, width, 1, Math.round(y));
        },
        [CANYON, look, left_m, PIXEL] as const,
      ),
    );
  for (const past of [0.02, 0.04, 0.06]) {
    for (const rim of CANYON.gaps!) {
      const far = CANYON.points.find(([x]) => x > rim)![0];
      expect(await edge(far + past), `${past} m past the rim at ${far}`).toBe(look.pebble.light);
    }
    // Points in the middle of a ledge, with no pebble there.
    for (const x of [62, 82, 198]) expect(await edge(x + past), `${past} m past ${x}`).toBe(look.soil);
  }
});

test('R12 the number on a distance sign stands in the middle of its plate', async ({ page }) => {
  await openDrawing(page);
  const flat: Track = { ...HILLS, points: [[-3, 0], [300, 0]], bumps: { ...HILLS.bumps, height_m: 0 } };
  // The second is a phone's at its real resolution.
  for (const [width, height] of [[1280, 720], [2265, 945]] as const) {
    const { above, below } = await page.evaluate(
      ([track, look, width, height, pixel]) => {
        const shot = (window as unknown as Window_).shot(track, look, 18, width, height);
        const at = eval(pixel) as Pixel;
        const { camera } = shot;
        const m = camera.scale;
        const [x, size] = [(20 - camera.left_m) * m, 0.6 * m];
        const top = camera.top_m * m - 2.8 * m - size;
        const dark = (y: number) => {
          for (let dx = -size * 0.7; dx < size * 0.7; dx++) if (at(shot, width, Math.round(x + dx), y)[0]! < 128) return true;
          return false;
        };
        const rows: number[] = [];
        for (let y = Math.ceil(top) + 1; y < Math.floor(top + size) - 1; y++) if (dark(y)) rows.push(y);
        return { above: rows[0]! - top, below: top + size - (rows.at(-1)! + 1) };
      },
      [flat, lookOf('hills'), width, height, PIXEL] as const,
    );
    expect(above).toBeGreaterThan(1);
    expect(Math.abs(above - below), `${above} above, ${below} below at ${width}`).toBeLessThanOrEqual(1);
  }
});

test('R18 the arch is lit on its upper left only, with no light on the shaded side of the ring', async ({ page }) => {
  await openDrawing(page);
  const look = lookOf('canyon');
  for (const [width, height] of SIZES) {
    const { left, right } = await page.evaluate(
      ([track, look, width, height, pixel, light]) => {
        const shot = (window as unknown as Window_).shot(track, look, 33, width, height);
        const at = eval(pixel) as Pixel;
        // As in `LANDMARKS.arch`: the middle of its ring near the start, and its radius.
        const x = width * (0.8 - 0.08 * (33 / 400));
        const [y, r] = [height * 0.36, height * 0.12];
        const count = { left: 0, right: 0 };
        for (let dy = Math.floor(-1.4 * r); dy < -0.05 * r; dy++) {
          for (let dx = Math.floor(-1.4 * r); dx < 1.4 * r; dx++) {
            const colour = at(shot, width, Math.round(x + dx), Math.round(y + dy));
            if (!light.every((v, k) => Math.abs(v - colour[k]!) <= 3)) continue;
            if (dx < 0) count.left++;
            else if (dx > 0.8 * r) count.right++;
          }
        }
        return count;
      },
      [
        CANYON, { ...look, layers: [], landmark: { ...look.landmark, over: 0 } }, width, height, PIXEL,
        [1, 3, 5].map((i) => Number.parseInt(look.landmark.light.slice(i, i + 2), 16)),
      ] as const,
    );
    expect(left).toBeGreaterThan(50);
    expect(right).toBe(0);
  }
});

test('R12 the picture of a fall has ground up to its edges and a brick below the ledges, clear of them', async ({ page }) => {
  const rows = await page.evaluate(async (icon) => {
    const image = new Image();
    const sized = icon.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"');
    image.src = `data:image/svg+xml,${encodeURIComponent(sized)}`;
    await image.decode();
    const ctx = new OffscreenCanvas(96, 96).getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    const { data } = ctx.getImageData(0, 0, 96, 96);
    // Per row: g = ground, reddish; b = brick, bluish; . = nothing.
    return Array.from({ length: 96 }, (_, y) =>
      Array.from({ length: 96 }, (_, x) => {
        const [r, , b, a] = data.slice(4 * (y * 96 + x), 4 * (y * 96 + x) + 4);
        if (a! < 128) return '.';
        return r! > b! + 30 ? 'g' : b! > r! + 30 ? 'b' : 'i';
      }).join(''),
    );
  }, FALL_ICON);
  const ledges = rows.findIndex((row) => row.includes('g'));
  const brick = rows.findIndex((row) => row.includes('b'));
  expect(brick).toBeGreaterThan(ledges + 4);
  for (const row of rows.slice(ledges + 4)) expect(row).toMatch(/^g+\.{4,}([bi.]*\.{4,})?g+$/);
});
