/** R18: the drawing code itself, on canvases of the test's own. */
import { expect, test, type Page } from '@playwright/test';
import { build as bundle } from 'vite';
import { PARTS, type PartId } from '../src/data/parts';
import { PALETTE } from '../src/render/palette';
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

/** Pixels of a garage with a floor below it, as `#rrggbb` at given points. */
const garageColours = (
  page: Page,
  cell: number,
  parts: { id: PartId; x: number; y: number }[],
  loose: number[],
  points: [number, number][],
  /** What of it is visible; the grid begins at (0, 0). */
  visible = { left: -20, top: -20, width: 24 * cell + 40, height: 12 * cell + 50 },
) =>
  page.evaluate(
    ([cell, parts, loose, points, visible]) => {
      const { drawGarage } = (window as unknown as Window_).drawing;
      const canvas = document.createElement('canvas');
      Object.assign(canvas, { width: 24 * cell + 40, height: 12 * cell + 50 });
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      const view = { blueprint: { parts }, loose, dragging: null, target: null, moving: null };
      const shown = { ...visible, left: visible.left + 20, top: visible.top + 20 };
      const layout = { left: 20, top: 20, cell };
      drawGarage(ctx, canvas.width, canvas.height, layout, shown, view as never);
      return points.map(([x, y]) => {
        const [r, g, b] = ctx.getImageData(x + 20, y + 20, 1, 1).data;
        return `#${[r, g, b].map((v) => v!.toString(16).padStart(2, '0')).join('')}`;
      });
    },
    [cell, parts, loose, points, visible] as const,
  );

test('R14 the garage has a floor, a border and a stronger line every 4 cells', async ({ page }) => {
  const { floor, grid, gridLine, gridStrong } = PALETTE;
  for (const cell of [13, 40]) {
    const [right, bottom] = [24 * cell, 12 * cell];
    const seen = await garageColours(page, cell, [], [], [
      // Beside the grid as well, and the joint moves with it.
      [-15, bottom + 20], [right + 10, bottom + 20], [4 * cell, bottom + 20], [cell, bottom + 20],
      [cell + 5, bottom + 2],
      [-1, 5], [0, 5], [right, 5], [5, -1], [5, bottom],
      [4 * cell - 1, 5], [4 * cell, 5], [5, bottom - 4 * cell - 1],
      [cell, 5], [cell - 1, 5], [cell + 5, 5],
    ]);
    expect(seen, `${cell} px`).toEqual([
      floor.base, floor.base, floor.joint, floor.base,
      floor.light,
      ...Array<string>(8).fill(gridStrong),
      gridLine, grid, grid,
    ]);
  }
});

test('R14 the sign of a loose part is on its corner on small cells, in its middle from 24 px on', async ({
  page,
}) => {
  const red = PALETTE.stop.base;
  // Beside the "!", within the sign; a neighbour at the right is drawn after the loose part.
  const parts = [{ id: 'motor-small', x: 5, y: 5 }, { id: 'brick-2x1', x: 6, y: 5 }] as const;
  const small = await garageColours(page, 13, [...parts], [0], [[6 * 13 + 4, 6 * 13 + 3], [5 * 13 + 3, 6 * 13 + 7]]);
  expect(small[0]).toBe(red);
  expect(small[1]).not.toBe(red);
  const large = await garageColours(page, 24, [...parts], [0], [[5 * 24 + 7, 6 * 24 + 12], [6 * 24 + 4, 6 * 24 + 3]]);
  expect(large[0]).toBe(red);
  expect(large[1]).not.toBe(red);

  // In the corner of what is visible it is whole; for a part out of sight there is none.
  const corner = [{ id: 'motor-small', x: 23, y: 11 }] as const;
  const visible = { left: 0, top: 0, width: 24 * 13, height: 12 * 13 };
  const at: [number, number][] = [[24 * 13 - 12, 7], [24 * 13 - 3, 7]];
  expect(await garageColours(page, 13, [...corner], [0], at, visible)).toEqual([red, red]);
  const left = { ...visible, width: 10 * 13 };
  const beside: [number, number][] = [[10 * 13 - 12, 7], [10 * 13 - 3, 7]];
  expect(await garageColours(page, 13, [...corner], [0], beside, left)).not.toContain(red);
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
