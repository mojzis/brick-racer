/** R18: the drawing code itself, on canvases of the test's own. */
import { expect, test, type Page } from '@playwright/test';
import { build as bundle } from 'vite';
import { PARTS, type PartId } from '../src/data/parts';
import type * as Drawing from './drawing';

let drawing: string;

test.beforeAll(async () => {
  const built = await bundle({
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      lib: { entry: 'e2e/drawing.ts', name: 'drawing', formats: ['iife'] },
    },
  });
  const [{ output }] = built as unknown as [{ output: [{ code: string }] }];
  drawing = output[0].code;
});

test.beforeEach(async ({ page }) => {
  await page.goto('about:blank');
  await page.addScriptTag({ content: `${drawing};window.drawing = drawing;` });
});

type Window_ = Window & { drawing: typeof Drawing };

/** A cell is 64 px here. */
const CELL = 64;
/** Brick, wheel, seat and a turned motor, apart from each other; the middle of each, CSS px. */
const PICTURES: { id: PartId; x: number; y: number; angle: number }[] = [
  { id: 'brick-2x1', x: 104, y: 72, angle: 0 },
  { id: 'wheel-t1', x: 260, y: 80, angle: 0.5 },
  { id: 'seat', x: 380, y: 100, angle: 0 },
  { id: 'motor-small', x: 480, y: 100, angle: 0.4 },
];

/** Alpha of the parts as a computer car and as the player's, on a canvas with nothing else. */
const raceAlphas = (page: Page, ratio: number) =>
  page.evaluate(
    ([pictures, cell, ratio]) => {
      const { drawRace } = (window as unknown as Window_).drawing;
      const scale = cell / 0.5;
      const parts = pictures.map(({ id, x, y, angle }, index) => ({
        id, index, x_m: x / scale, y_m: -y / scale, angle_rad: angle, attached: true, burning: false,
      }));
      const car = (parts: unknown[]) =>
        ({ view: { parts }, order: parts.map((_, i) => i) }) as never;
      const none = 'transparent';
      const lit = { light: none, base: none, shade: none };
      const course = {
        // Far below, and the finish far to the right.
        ground: [{ x: -100, y: -100 }, { x: 1000, y: -100 }],
        wall_height_m: 0,
        start_x_m: 900,
        length_m: 0,
        look: {
          sky: { top: none, low: none },
          layers: [{ shape: 'round', speed: 0.3, top: 0.4, ...lit }],
          landmark: { kind: 'sun', over: 0, ...lit },
          turf: lit, soil: none, deep: none, pebble: lit, dust: lit,
        },
      } as never;
      const alphas = (player: unknown[], rivals: unknown[][]) => {
        const canvas = document.createElement('canvas');
        Object.assign(canvas, { width: 560 * ratio, height: 200 * ratio });
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
        ctx.scale(ratio, ratio);
        drawRace(ctx, 560, 200, { left_m: 0, top_m: 0, scale }, course, car(player), rivals.map(car));
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        return Array.from({ length: data.length / 4 }, (_, i) => data[4 * i + 3]! / 255);
      };
      return { solid: alphas(parts, []), pale: alphas([], [parts]), width: 560 * ratio };
    },
    [PICTURES, CELL, ratio] as const,
  );

for (const ratio of [1, 2]) {
  test(`R18 faded: a computer car is one even pale picture at DPR ${ratio}`, async ({ page }) => {
    const { solid, pale, width } = await raceAlphas(page, ratio);
    const at = (x: number, y: number) => pale[y * ratio * width + x * ratio]!;
    for (const [what, x, y] of [
      ['face', 104, 72],
      ['shade edge', 161, 72],
      ['outline', 41, 72],
      ['tyre', 260, 111],
    ] as const) {
      expect(Math.abs(at(x, y) - 0.4), `${what}: ${at(x, y)}`).toBeLessThanOrEqual(0.02);
    }
    // Every pixel, also the soft ones at the edges: the same picture, only paler.
    expect(solid.filter((a) => a === 1).length).toBeGreaterThan(15_000 * ratio ** 2);
    expect(solid.filter((a, i) => Math.abs(pale[i]! - 0.4 * a) > 0.02)).toEqual([]);
  });
}

test('R18 faded: the place a part is dragged from is evenly pale', async ({ page }) => {
  for (const id of ['brick-2x1', 'wheel-t1', 'seat', 'motor-small'] as const) {
    const { w, h } = PARTS[id];
    const shares = await page.evaluate(
      ([id, cell]) => {
        const { drawGarage } = (window as unknown as Window_).drawing;
        const pixels = (parts: unknown[], dragging: number | null) => {
          const canvas = document.createElement('canvas');
          Object.assign(canvas, { width: 24 * cell, height: 12 * cell });
          const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
          const view = { blueprint: { parts }, loose: [], dragging, target: null, moving: null };
          const all = { left: 0, top: 0, width: canvas.width, height: canvas.height };
          drawGarage(ctx, canvas.width, canvas.height, { left: 0, top: 0, cell }, all, view as never);
          return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        };
        const parts = [{ id, x: 4, y: 3 }];
        const [empty, solid, pale] = [pixels([], null), pixels(parts, null), pixels(parts, 0)];
        const shares: number[] = [];
        for (let i = 0; i < empty.length; i++) {
          const full = solid[i]! - empty[i]!;
          // Enough of a difference to tell the alpha from it.
          if (Math.abs(full) > 100) shares.push((pale[i]! - empty[i]!) / full);
        }
        return shares;
      },
      [id, CELL] as const,
    );
    expect(shares.length, id).toBeGreaterThan(w * h * 1000);
    expect(shares.filter((share) => Math.abs(share - 0.25) > 0.02), id).toEqual([]);
  }
});

/** Marks on the hub: separate spots that are much darker than its metal. */
const hubMarks = (page: Page, id: PartId, side: number) =>
  page.evaluate(
    ([part, side]) => {
      const { drawPart } = (window as unknown as Window_).drawing;
      const canvas = document.createElement('canvas');
      Object.assign(canvas, { width: 3 * side, height: 3 * side });
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      drawPart(ctx, part, side, side, side);
      const { data, width } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const hub = (part as unknown as { radius_m: number }).radius_m * 2 * side * 0.5;
      const dark = new Set<number>();
      for (let i = 0; i < data.length / 4; i++) {
        const [x, y] = [(i % width) + 0.5 - 1.5 * side, Math.floor(i / width) + 0.5 - 1.5 * side];
        if (Math.hypot(x, y) < hub && data[4 * i]! < 130) dark.add(i);
      }
      let marks = 0;
      for (const first of dark) {
        marks++;
        const spot = [first];
        dark.delete(first);
        // The list grows while it is walked.
        for (const i of spot) {
          for (const next of [i - 1, i + 1, i - width, i + width]) if (dark.delete(next)) spot.push(next);
        }
      }
      return marks;
    },
    [PARTS[id], side] as const,
  );

test('R18 hub: a wheel has as many marks as its tier, and the first one a nut', async ({ page }) => {
  // The shop's pictures at DPR 1, and larger.
  for (const side of [22, 64]) {
    const marks: number[] = [];
    for (const id of ['wheel-small', 'wheel-t1', 'wheel-t2', 'wheel-t3'] as const) {
      marks.push(await hubMarks(page, id, side));
    }
    expect(marks, `at ${side}`).toEqual([1, 1, 2, 3]);
  }
});
