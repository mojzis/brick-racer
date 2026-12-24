import { describe, expect, it } from 'vitest';
import { PARTS } from '../src/data/parts';
import {
  fitView,
  footprintRect,
  gridFrame,
  inGrid,
  inRect,
  layoutAt,
  panBy,
  partAt,
  placedSlack,
  snapCell,
  toCells,
  WOBBLE,
  zoomAt,
  type Footprint,
  type GridView,
  type Rect,
  type ZoomStep,
} from '../src/render/grid-geometry';
import { seededRandom } from '../src/sim/random';
import { REF } from './cars';

/** 24 × 12 cells of 40 px: x 100 to 1060, y -140 to 340. */
const L = { left: 100, top: -140, cell: 40 };
const brick = { w: 2, h: 1 };
const seat = { w: 1, h: 2 };

describe('grid geometry', () => {
  it('fits whole-pixel cells inside the area with a margin', () => {
    const area = { left: 0, top: 0, width: 1012, height: 532 };
    expect(layoutAt(gridFrame(area, area), { step: 0, x: 0, y: 0 })).toEqual({
      left: 26,
      top: 26,
      cell: 40,
    });
  });

  it('flips y: cell row 0 is at the bottom', () => {
    expect(footprintRect(L, { x: 0, y: 0, ...brick })).toEqual({
      left: 100,
      top: 300,
      width: 80,
      height: 40,
    });
    expect(footprintRect(L, { x: 23, y: 10, ...seat })).toEqual({
      left: 1020,
      top: -140,
      width: 40,
      height: 80,
    });
    expect(toCells(L, 100, 340)).toEqual({ x: 0, y: 0 });
    expect(toCells(L, 1060, -140)).toEqual({ x: 24, y: 12 });
  });

  it('knows what is inside the grid', () => {
    expect(inGrid(L, 101, -139)).toBe(true);
    expect(inGrid(L, 99, 100)).toBe(false);
    expect(inGrid(L, 300, 341)).toBe(false);
  });

  it('widens the grid by the slack on all four sides', () => {
    for (const [px, py] of [
      [94, 100],
      [1066, 100],
      [300, -146],
      [300, 346],
    ] as const) {
      expect(inGrid(L, px, py)).toBe(false);
      expect(inGrid(L, px, py, 6.5)).toBe(true);
      expect(inGrid(L, px, py, 5.5)).toBe(false);
    }
  });

  it.each([32, 41, 80])('covers every grab of an edge part at %i px cells', (cell) => {
    const layout = { left: 100, top: 100, cell };
    const slack = placedSlack(cell);
    const right = 100 + 24 * cell;
    const bottom = 100 + 12 * cell;
    const parts = [
      { x: 0, y: 0, w: 1, h: 1 },
      { x: 23, y: 11, w: 1, h: 1 },
    ];
    for (let px = 50; px <= right + 50; px++) {
      for (let py = 50; py <= bottom + 50; py++) {
        if (partAt(layout, parts, px, py) !== null && !inGrid(layout, px, py, slack)) {
          expect.fail(`${px},${py} grabs a part but drops outside`);
        }
      }
    }
    const mid = 100 + 4 * cell;
    expect(inGrid(layout, 100 - slack - 0.5, mid, slack)).toBe(false);
    expect(inGrid(layout, right + slack + 0.5, mid, slack)).toBe(false);
    expect(inGrid(layout, mid, 100 - slack - 0.5, slack)).toBe(false);
    expect(inGrid(layout, mid, bottom + slack + 0.5, slack)).toBe(false);
  });

  it('snaps a part held at its centre to the nearest cell', () => {
    const grab = { x: 1, y: 0.5 };
    // The centre of a brick at (4,1).
    expect(snapCell(L, 300, 280, grab, brick)).toEqual({ x: 4, y: 1 });
    expect(snapCell(L, 319, 261, grab, brick)).toEqual({ x: 4, y: 1 });
    expect(snapCell(L, 321, 259, grab, brick)).toEqual({ x: 5, y: 2 });
  });

  it('keeps the grab point of a placed part', () => {
    // Held at the upper cell of a seat standing at (3,2).
    expect(snapCell(L, 240, 200, { x: 0.5, y: 1.5 }, seat)).toEqual({ x: 3, y: 2 });
  });

  it('clamps so that the whole part stays in the grid', () => {
    const grab = { x: 1, y: 0.5 };
    expect(snapCell(L, 100, 340, grab, brick)).toEqual({ x: 0, y: 0 });
    expect(snapCell(L, 1059, -139, grab, brick)).toEqual({ x: 22, y: 11 });
    expect(snapCell(L, 1059, -139, { x: 0.5, y: 1 }, seat)).toEqual({ x: 23, y: 10 });
  });

  it('grabs the part under the pointer, even when another is within reach', () => {
    const parts = [
      { x: 0, y: 0, ...brick },
      { x: 2, y: 0, w: 1, h: 1 },
    ];
    expect(partAt(L, parts, 179, 320)).toBe(0);
    expect(partAt(L, parts, 181, 320)).toBe(1);
  });

  it('grabs the nearest part within a widened footprint from an empty cell', () => {
    // 40 px cells: a part 40 px high reaches 4 px above and below itself.
    const parts = [
      { x: 0, y: 0, ...brick },
      { x: 0, y: 1, w: 1, h: 1 },
    ];
    expect(partAt(L, parts, 170, 297)).toBe(0);
    expect(partAt(L, parts, 170, 290)).toBeNull();
    expect(partAt(L, parts, 141, 270)).toBe(1);
    expect(partAt(L, [], 141, 270)).toBeNull();
  });
});

/** `#grid-area` at each window size, and what the strip of zoom buttons takes of it. */
const FRAMES = ([
  ['1280x720', 1032, 712, 0, 52, [40, 57, 82]],
  ['863x360', 682, 352, 52, 0, [24, 31, 41]],
  ['568x320', 404, 312, 52, 0, [13, 20, 32]],
  ['390x844', 226, 836, 0, 52, [8, 12, 18]],
] as const).map(([name, width, height, column, row, cells]) => {
  const area: Rect = { left: 4, top: 4, width, height };
  const visible = { left: 4 + column, top: 4 + row, width: width - column, height: height - row };
  return { name, frame: gridFrame(area, visible), cells };
});
const STEPS: readonly ZoomStep[] = [0, 1, 2];

const block = (x: number, y: number, w: number, h: number): Footprint => ({ x, y, w, h });
const BUILDS: [string, Footprint[]][] = [
  ['the starter car', REF.parts.map((p) => block(p.x + 7, p.y, PARTS[p.id].w, PARTS[p.id].h))],
  ['24 x 4', [block(0, 0, 24, 4)]],
  ['12 x 8', [block(6, 0, 12, 8)]],
  ['24 x 12', [block(0, 0, 24, 12)]],
  ['a build in a top corner', [block(20, 9, 4, 3)]],
  ['one in the middle', [block(8, 4, 5, 5)]],
];

describe.each(FRAMES)('R14 the view of the grid at $name', ({ frame, cells }) => {
  const { visible } = frame;
  const [right, bottom] = [visible.left + visible.width, visible.top + visible.height];
  const random = seededRandom(3);
  const anywhere = (step: ZoomStep): GridView =>
    panBy(frame, { step, x: 12, y: 6 }, (random() - 0.5) * 3000, (random() - 0.5) * 3000);

  it('R14 has three steps, the nearest as large as on the old grid', () => {
    expect(frame.cells).toEqual(cells);
  });

  it('R14 shows the whole grid at the far step', () => {
    const l = layoutAt(frame, { step: 0, x: 0, y: 0 });
    expect(l.left).toBeGreaterThanOrEqual(visible.left);
    expect(l.top).toBeGreaterThanOrEqual(visible.top);
    expect(l.left + 24 * l.cell).toBeLessThanOrEqual(right);
    expect(l.top + 12 * l.cell).toBeLessThanOrEqual(bottom);
  });

  it.each(BUILDS)('R14 opens on %s at the nearest step that holds it', (_name, parts) => {
    const x0 = Math.max(-0.65, Math.min(...parts.map((p) => p.x)) - 1);
    const x1 = Math.min(24.65, Math.max(...parts.map((p) => p.x + p.w)) + 1);
    const y0 = Math.min(...parts.map((p) => p.y)) - 0.65;
    const y1 = Math.min(12.65, Math.max(...parts.map((p) => p.y + p.h)) + 1);
    const view = fitView(frame, parts);
    // Half a pixel of rounding.
    const r = footprintRect(layoutAt(frame, view), block(x0, y0, x1 - x0, y1 - y0));
    expect(r.left).toBeGreaterThanOrEqual(visible.left - 0.5);
    expect(r.top).toBeGreaterThanOrEqual(visible.top - 0.5);
    expect(r.left + r.width).toBeLessThanOrEqual(right + 0.5);
    expect(r.top + r.height).toBeLessThanOrEqual(bottom + 0.5);
    if (view.step === 2) return;
    const nearer = cells[view.step + 1]!;
    const fits = (x1 - x0) * nearer <= visible.width && (y1 - y0) * nearer <= visible.height;
    expect(fits).toBe(false);
  });

  it('R14 opens an empty grid near, at the bottom middle', () => {
    const view = fitView(frame, []);
    expect(view.step).toBe(2);
    const l = layoutAt(frame, view);
    expect(Math.abs(l.left + 12 * l.cell - visible.left - visible.width / 2)).toBeLessThanOrEqual(0.5);
    const below = bottom - l.top - 12 * l.cell;
    // In a window higher than the grid that is the middle.
    if (13.3 * l.cell < visible.height) expect(Math.abs(below - (l.top - visible.top))).toBeLessThanOrEqual(1);
    else expect(Math.abs(below - 0.65 * l.cell)).toBeLessThanOrEqual(0.5);
  });

  it('R14 a pan moves the grid by as much and stops at its edges', () => {
    let moved = 0;
    for (let n = 0; n < 300; n++) {
      const view = anywhere(STEPS[n % 3]!);
      const from = layoutAt(frame, view);
      const [dx, dy] = [Math.round((random() - 0.5) * 200), Math.round((random() - 0.5) * 200)];
      const to = layoutAt(frame, panBy(frame, view, dx, dy));
      const margin = 0.65 * from.cell + 0.5;
      for (const [start, end, by, low, high, size] of [
        [from.left, to.left, dx, visible.left, right, 24 * from.cell],
        [from.top, to.top, dy, visible.top, bottom, 12 * from.cell],
      ] as const) {
        if (size + 1.3 * from.cell <= high - low) {
          expect(end).toBe(start);
          continue;
        }
        expect(end).toBeLessThanOrEqual(low + margin);
        expect(end + size).toBeGreaterThanOrEqual(high - margin);
        const stopped = end >= low + margin - 1 || end + size <= high - margin + 1;
        if (!stopped) {
          expect(Math.abs(end - start - by)).toBeLessThanOrEqual(1);
          moved++;
        }
      }
    }
    expect(moved).toBeGreaterThanOrEqual(50);
  });

  it('R14 a big wheel in any edge cell can be brought into view whole', () => {
    for (const step of STEPS) {
      const far = 100 * cells[2];
      // Panned to the bottom left, then to the top right corner; half a pixel of rounding.
      const low = layoutAt(frame, panBy(frame, { step, x: 12, y: 6 }, far, -far));
      expect(low.left - 0.6 * low.cell).toBeGreaterThanOrEqual(visible.left - 0.5);
      expect(low.top + 12.6 * low.cell).toBeLessThanOrEqual(bottom + 0.5);
      const high = layoutAt(frame, panBy(frame, { step, x: 12, y: 6 }, -far, far));
      expect(high.left + 24.6 * high.cell).toBeLessThanOrEqual(right + 0.5);
      expect(high.top - 0.6 * high.cell).toBeGreaterThanOrEqual(visible.top - 0.5);
    }
  });

  it('R14 a step keeps the cell under the fingers, unless the edge of the grid is in the way', () => {
    let kept = 0;
    for (let n = 0; n < 600; n++) {
      const view = anywhere(STEPS[n % 3]!);
      const px = visible.left + random() * visible.width;
      const py = visible.top + random() * visible.height;
      const step = STEPS[(n + 1 + (n % 2)) % 3]!;
      const before = toCells(layoutAt(frame, view), px, py);
      const l = layoutAt(frame, zoomAt(frame, view, step, px, py));
      const after = toCells(l, px, py);
      const margin = 0.65 * l.cell + 1;
      const atEdge = (start: number, size: number, low: number, high: number) =>
        start >= low + margin - 2 || start + size <= high - margin + 2;
      for (const [a, b, edge] of [
        [before.x, after.x, atEdge(l.left, 24 * l.cell, visible.left, right)],
        [before.y, after.y, atEdge(l.top, 12 * l.cell, visible.top, bottom)],
      ] as const) {
        if (edge) continue;
        expect(Math.abs(a - b)).toBeLessThan(0.15);
        kept++;
      }
    }
    expect(kept).toBeGreaterThanOrEqual(100);
  });

  it('R14 out and in again shows the same cells', () => {
    const view = fitView(frame, []);
    const home = layoutAt(frame, view);
    expect(layoutAt(frame, { ...view, step: 0 })).not.toEqual(home);
    expect(layoutAt(frame, { ...{ ...view, step: 0 }, step: 2 })).toEqual(home);
    // By pointer an axis that showed whole keeps its middle too.
    const out = zoomAt(frame, view, 0, visible.left + visible.width / 2, visible.top + 20);
    expect(out.x).toBeCloseTo(12);
  });

  it('R14 a press and release on a part cut by the edge keeps it, a hidden one is not grabbed', () => {
    let cut = 0;
    let hidden = 0;
    for (let n = 0; n < 120; n++) {
      const layout = layoutAt(frame, anywhere(STEPS[n % 3]!));
      const parts = Array.from({ length: 24 * 12 }, (_, i) => block(i % 24, Math.floor(i / 24), 1, 1))
        .filter(() => random() < 0.35);
      const slack = placedSlack(layout.cell);
      for (let i = 0; i < 60; i++) {
        // Along the four edges, up to 12 px inside.
        const [along, deep] = [random(), Math.floor(random() * 12)];
        const [px, py] = [
          [visible.left + deep, visible.top + along * visible.height],
          [right - deep, visible.top + along * visible.height],
          [visible.left + along * visible.width, visible.top + deep],
          [visible.left + along * visible.width, bottom - deep],
        ][i % 4] as [number, number];
        const index = partAt(layout, parts, px, py, visible);
        if (index === null) {
          if (partAt(layout, parts, px, py) !== null) hidden++;
          continue;
        }
        const part = parts[index]!;
        const r = footprintRect(layout, part);
        const inside = r.left < right && r.left + r.width > visible.left && r.top < bottom && r.top + r.height > visible.top;
        expect(inside).toBe(true);
        const at = toCells(layout, px, py);
        const grab = { x: at.x - part.x, y: at.y - part.y };
        expect(snapCell(layout, px, py, grab, part)).toEqual({ x: part.x, y: part.y });
        for (const [wx, wy] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]] as const) {
          const kept =
            inRect(visible, px + wx, py + wy, WOBBLE) && inGrid(layout, px + wx, py + wy, slack);
          if (!kept) expect.fail(`${px},${py} wobbles off by ${wx},${wy}`);
        }
        cut++;
      }
    }
    expect(cut).toBeGreaterThanOrEqual(500);
    // Cells of 48 px and more reach no farther than themselves.
    if (cells[1] < 40) expect(hidden).toBeGreaterThanOrEqual(5);
  });
});

it('R14 a pan after a step starts from what shows, not from a middle past the edge', () => {
  const { frame } = FRAMES[0]!;
  const view: GridView = { ...fitView(frame, [block(9, 0, 6, 4)]), step: 1 };
  expect(layoutAt(frame, panBy(frame, view, 0, 60)).top - layoutAt(frame, view).top).toBe(60);
});
