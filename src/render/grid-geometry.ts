/**
 * The only place that converts between screen (CSS px, y down) and build grid (cells, y up).
 * Plain numbers in and out.
 */
import { GRID, GRID_V1 } from '../data/grid';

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
export const WOBBLE = 4;

/** Room in cells around the grid: the largest wheel hangs 0.6 out of its cell, on every side. */
const ROOM = 0.65;
/** The room around the 12 x 8 grid, which gives the size of the near cells. */
const ROOM_V1 = 0.25;

/** Far, middle, near. */
export type ZoomStep = 0 | 1 | 2;
export const NEAREST = 2;

/** What the window gives the grid. */
export interface GridFrame {
  /** Where the grid shows and takes presses; it runs on, unseen, under what lies beside it. */
  visible: Rect;
  /** Side of a cell at each step, whole CSS px. */
  cells: readonly [number, number, number];
}

/**
 * What of the grid is looked at: the cell wanted in the middle of the visible area, fractional,
 * y up. `layoutAt` keeps the grid in view, so the middle may show another one; an axis keeps
 * the wish while the whole grid is in view on it.
 */
export interface GridView {
  step: ZoomStep;
  x: number;
  y: number;
}

/** The largest whole-pixel cell with which a grid and the room around it fit. */
function fitCell(
  { width, height }: Rect,
  grid: { width: number; height: number },
  room: number,
): number {
  const cell = Math.min(width / (grid.width + 2 * room), height / (grid.height + 2 * room));
  return Math.max(1, Math.floor(cell));
}

/**
 * Far shows the whole grid. Near has the cells of the 12 x 8 grid, which had the visible area and
 * the zoom buttons' strip, together `area`, to itself.
 */
export function gridFrame(area: Rect, visible: Rect): GridFrame {
  const far = fitCell(visible, GRID, ROOM);
  const near = Math.max(far, fitCell(area, GRID_V1, ROOM_V1));
  return { visible, cells: [far, Math.round(Math.sqrt(far * near)), near] };
}

/** The middle of a stretch of `px` along an axis of `size` cells; null when all of it shows. */
function clampMiddle(middle: number, size: number, cell: number, px: number): number | null {
  const half = px / cell / 2;
  if (2 * half >= size + 2 * ROOM) return null;
  return Math.min(Math.max(middle, half - ROOM), size + ROOM - half);
}

export function layoutAt({ visible, cells }: GridFrame, view: GridView): GridLayout {
  const cell = cells[view.step];
  const x = clampMiddle(view.x, GRID.width, cell, visible.width) ?? GRID.width / 2;
  const y = clampMiddle(view.y, GRID.height, cell, visible.height) ?? GRID.height / 2;
  return {
    left: Math.round(visible.left + visible.width / 2 - x * cell),
    top: Math.round(visible.top + visible.height / 2 - (GRID.height - y) * cell),
    cell,
  };
}

/** The view with another middle, as far as the grid's edges let it. */
function lookAt({ visible, cells }: GridFrame, view: GridView, x: number, y: number): GridView {
  const cell = cells[view.step];
  return {
    step: view.step,
    x: clampMiddle(x, GRID.width, cell, visible.width) ?? view.x,
    y: clampMiddle(y, GRID.height, cell, visible.height) ?? view.y,
  };
}

/**
 * Moves the grid with a finger that moved by so many CSS px, from the middle that shows: the wished
 * one may lie past the edge, and the first of the movement would be lost.
 */
export function panBy(frame: GridFrame, view: GridView, dx: number, dy: number): GridView {
  const cell = frame.cells[view.step];
  const shown = lookAt(frame, view, view.x, view.y);
  return lookAt(frame, shown, shown.x - dx / cell, shown.y + dy / cell);
}

/** Another step, with the cell under a screen point kept there. */
export function zoomAt(
  frame: GridFrame,
  view: GridView,
  step: ZoomStep,
  px: number,
  py: number,
): GridView {
  const { visible } = frame;
  const at = toCells(layoutAt(frame, view), px, py);
  const cell = frame.cells[step];
  return lookAt(
    frame,
    { ...view, step },
    at.x - (px - visible.left - visible.width / 2) / cell,
    at.y + (py - visible.top - visible.height / 2) / cell,
  );
}

/**
 * The nearest view of the whole build with a free cell left, right and above, where the grid has
 * one, and with the room for wheels below and at the grid's edges. Without parts the bottom middle of the grid.
 */
export function fitView(frame: GridFrame, parts: readonly Footprint[]): GridView {
  if (parts.length === 0) return lookAt(frame, { step: NEAREST, x: GRID.width / 2, y: 0 }, GRID.width / 2, 0);
  const left = Math.max(-ROOM, Math.min(...parts.map((p) => p.x)) - 1);
  const right = Math.min(GRID.width + ROOM, Math.max(...parts.map((p) => p.x + p.w)) + 1);
  const bottom = Math.min(...parts.map((p) => p.y)) - ROOM;
  const top = Math.min(GRID.height + ROOM, Math.max(...parts.map((p) => p.y + p.h)) + 1);
  const { cells, visible } = frame;
  const fits = (step: ZoomStep) =>
    (right - left) * cells[step] <= visible.width && (top - bottom) * cells[step] <= visible.height;
  const step = ([2, 1] as const).find(fits) ?? 0;
  const [x, y] = [(left + right) / 2, (bottom + top) / 2];
  return lookAt(frame, { step, x, y }, x, y);
}

/** `slack` widens the rectangle on all four sides. */
export function inRect(r: Rect, px: number, py: number, slack = 0): boolean {
  return (
    px >= r.left - slack &&
    px <= r.left + r.width + slack &&
    py >= r.top - slack &&
    py <= r.top + r.height + slack
  );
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

export const meets = (a: Rect, b: Rect): boolean =>
  a.left < b.left + b.width &&
  b.left < a.left + a.width &&
  a.top < b.top + b.height &&
  b.top < a.top + a.height;

/**
 * Index of the part a press grabs: the one under the pointer, else the nearest of those
 * whose footprint, widened to `MIN_TARGET` around its centre, contains it. A part that lies
 * wholly outside `visible` can't be grabbed.
 */
export function partAt(
  layout: GridLayout,
  parts: readonly Footprint[],
  px: number,
  py: number,
  visible?: Rect,
): number | null {
  let best: number | null = null;
  let bestDistance = Infinity;
  parts.forEach((part, index) => {
    const r = footprintRect(layout, part);
    if (visible && !meets(r, visible)) return;
    const reachX = Math.max(r.width, MIN_TARGET) / 2;
    const reachY = Math.max(r.height, MIN_TARGET) / 2;
    if (Math.abs(px - r.left - r.width / 2) > reachX) return;
    if (Math.abs(py - r.top - r.height / 2) > reachY) return;
    const d = distance(r, px, py);
    if (d < bestDistance) [best, bestDistance] = [index, d];
  });
  return best;
}
