import { describe, expect, it } from 'vitest';
import {
  fitGrid,
  footprintRect,
  inGrid,
  partAt,
  placedSlack,
  snapCell,
  toCells,
} from '../src/render/grid-geometry';

/** 12 × 8 cells of 40 px: x 100 to 580, y 20 to 340. */
const L = { left: 100, top: 20, cell: 40 };
const brick = { w: 2, h: 1 };
const seat = { w: 1, h: 2 };

describe('grid geometry', () => {
  it('fits whole-pixel cells inside the area with a margin', () => {
    expect(fitGrid({ left: 0, top: 0, width: 500, height: 360 })).toEqual({
      left: 10,
      top: 20,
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
    expect(footprintRect(L, { x: 11, y: 6, ...seat })).toEqual({
      left: 540,
      top: 20,
      width: 40,
      height: 80,
    });
    expect(toCells(L, 100, 340)).toEqual({ x: 0, y: 0 });
    expect(toCells(L, 580, 20)).toEqual({ x: 12, y: 8 });
  });

  it('knows what is inside the grid', () => {
    expect(inGrid(L, 101, 21)).toBe(true);
    expect(inGrid(L, 99, 100)).toBe(false);
    expect(inGrid(L, 300, 341)).toBe(false);
  });

  it('widens the grid by the slack on all four sides', () => {
    for (const [px, py] of [
      [94, 100],
      [586, 100],
      [300, 14],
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
    const right = 100 + 12 * cell;
    const bottom = 100 + 8 * cell;
    const parts = [
      { x: 0, y: 0, w: 1, h: 1 },
      { x: 11, y: 7, w: 1, h: 1 },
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
    expect(snapCell(L, 579, 21, grab, brick)).toEqual({ x: 10, y: 7 });
    expect(snapCell(L, 579, 21, { x: 0.5, y: 1 }, seat)).toEqual({ x: 11, y: 6 });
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
