/**
 * The only place that converts between screen (CSS px, y down) and build grid (cells, y up).
 * Plain numbers in and out.
 */
import { GRID } from '../data/grid';

export interface GridLayout {
  /** Top-left corner of the grid, CSS px. */
  left: number;
  top: number;
  /** Side of one cell, CSS px. */
  cell: number;
}

export interface Size {
  w: number;
  h: number;
}

export interface Footprint extends Size {
  /** Bottom-left cell, y up. */
  x: number;
  y: number;
}

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Smallest side of the area that grabs a part, CSS px. */
export const MIN_TARGET = 48;

/** How far a finger may wobble between pressing a placed part and letting go, CSS px. */
const WOBBLE = 4;

/** Room in cells around the grid, for studs on top and big wheels below. */
const MARGIN = 0.25;

/** The largest whole-pixel cell that fits the area, centred in it. */
export function fitGrid(area: Rect): GridLayout {
  const cell = Math.max(
    1,
    Math.floor(
      Math.min(area.width / (GRID.width + 2 * MARGIN), area.height / (GRID.height + 2 * MARGIN)),
    ),
  );
  return {
    left: Math.round(area.left + (area.width - cell * GRID.width) / 2),
    top: Math.round(area.top + (area.height - cell * GRID.height) / 2),
    cell,
  };
}

export function footprintRect(layout: GridLayout, { x, y, w, h }: Footprint): Rect {
  return {
    left: layout.left + x * layout.cell,
    top: layout.top + (GRID.height - y - h) * layout.cell,
    width: w * layout.cell,
    height: h * layout.cell,
  };
}

/** A screen point in cells, fractional, y up. */
export function toCells(layout: GridLayout, px: number, py: number): { x: number; y: number } {
  return { x: (px - layout.left) / layout.cell, y: GRID.height - (py - layout.top) / layout.cell };
}

/** `slack` widens the grid on all four sides, CSS px. */
export function inGrid(layout: GridLayout, px: number, py: number, slack = 0): boolean {
  const { x, y } = toCells(layout, px, py);
  const s = slack / layout.cell;
  return x >= -s && x <= GRID.width + s && y >= -s && y <= GRID.height + s;
}

/**
 * The slack for dropping a placed part. It has to cover how far `partAt` reaches past the
 * grid, or a press that doesn't move would take the part off.
 */
export function placedSlack(cell: number): number {
  return Math.max(0, (MIN_TARGET - cell) / 2) + WOBBLE;
}

/**
 * The cell for a dragged part's bottom-left corner. `grab` is where the part is held, in
 * cells from that corner. Nearest cell, clamped so that the whole part stays in the grid.
 */
export function snapCell(
  layout: GridLayout,
  px: number,
  py: number,
  grab: { x: number; y: number },
  size: Size,
): { x: number; y: number } {
  const at = toCells(layout, px, py);
  const clamp = (v: number, max: number) => Math.min(Math.max(Math.round(v), 0), max);
  return {
    x: clamp(at.x - grab.x, GRID.width - size.w),
    y: clamp(at.y - grab.y, GRID.height - size.h),
  };
}

/** From a point to the nearest point of a rectangle; 0 inside. */
function distance(r: Rect, px: number, py: number): number {
  return Math.hypot(
    Math.max(r.left - px, 0, px - r.left - r.width),
    Math.max(r.top - py, 0, py - r.top - r.height),
  );
}

/**
 * Index of the part a press grabs: the one under the pointer, else the nearest of those
 * whose footprint, widened to `MIN_TARGET` around its centre, contains it.
 */
export function partAt(
  layout: GridLayout,
  parts: readonly Footprint[],
  px: number,
  py: number,
): number | null {
  let best: number | null = null;
  let bestDistance = Infinity;
  parts.forEach((part, index) => {
    const r = footprintRect(layout, part);
    const reachX = Math.max(r.width, MIN_TARGET) / 2;
    const reachY = Math.max(r.height, MIN_TARGET) / 2;
    if (Math.abs(px - r.left - r.width / 2) > reachX) return;
    if (Math.abs(py - r.top - r.height / 2) > reachY) return;
    const d = distance(r, px, py);
    if (d < bestDistance) [best, bestDistance] = [index, d];
  });
  return best;
}
