/** The one drawing of each part: flat colours and studs. Used by grid, ghost, tray and race. */
import { GRID } from '../data/grid';
import type { Part, PartId } from '../data/parts';

const COLOURS: Record<PartId, string> = {
  'brick-2x1': '#e8553d',
  seat: '#3d7de8',
  'wheel-small': '#2b2b33',
  'wheel-t1': '#2b2b33',
  'motor-small': '#8a55c9',
  'motor-t1': '#6b36ad',
  'battery-small': '#3f9e4d',
};

/** Stud height, in cells. */
const STUD = 0.18;

/** How far the drawing may reach outside the footprint, in cells. */
export function overhang(part: Readonly<Part>): number {
  return part.kind === 'wheel'
    ? Math.max(0, part.radius_m / GRID.cell_m - 0.5)
    : STUD;
}

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function box(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  colour: string,
) {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w, h);
}

/** `left` and `top` are the footprint's top-left corner, `cell` the side of a cell. */
export function drawPart(
  ctx: CanvasRenderingContext2D,
  part: Readonly<Part>,
  left: number,
  top: number,
  cell: number,
): void {
  const width = part.w * cell;
  const height = part.h * cell;
  const colour = COLOURS[part.id];
  const cx = left + width / 2;
  const cy = top + height / 2;

  if (part.kind === 'wheel') {
    const r = (part.radius_m / GRID.cell_m) * cell;
    disc(ctx, cx, cy, r, colour);
    disc(ctx, cx, cy, r * 0.55, '#c9ced8');
    disc(ctx, cx, cy, r * 0.18, '#555b66');
    return;
  }

  // The seat's upper cell is the driver, not a block.
  const bodyTop = part.kind === 'seat' ? top + cell : top;
  if (part.kind !== 'seat') {
    for (let stud = 0; stud < part.w; stud++) {
      box(ctx, left + (stud + 0.25) * cell, top - STUD * cell, cell * 0.5, STUD * cell, colour);
    }
  }
  box(ctx, left + 1, bodyTop, width - 2, top + height - bodyTop - 1, colour);

  if (part.kind === 'seat') {
    // Seat back, driver's body, head and helmet.
    box(ctx, left + cell * 0.08, top + cell * 0.45, cell * 0.18, cell * 0.55, '#24508f');
    box(ctx, left + cell * 0.3, top + cell * 0.7, cell * 0.45, cell * 0.3, '#f5b82e');
    disc(ctx, cx, top + cell * 0.45, cell * 0.28, '#f2c196');
    ctx.fillStyle = '#e8553d';
    ctx.beginPath();
    ctx.arc(cx, top + cell * 0.4, cell * 0.3, Math.PI, Math.PI * 2);
    ctx.fill();
    disc(ctx, cx + cell * 0.1, top + cell * 0.5, cell * 0.04, '#2b2b33');
  } else if (part.kind === 'motor') {
    disc(ctx, cx, cy, cell * 0.3, '#c9ced8');
    disc(ctx, cx, cy, cell * 0.12, '#555b66');
  } else if (part.kind === 'battery') {
    // A lightning bolt.
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    for (const [x, y] of [[0.58, 0.12], [0.26, 0.56], [0.46, 0.56], [0.4, 0.88], [0.74, 0.42], [0.54, 0.42]]) {
      ctx.lineTo(left + x! * cell, top + y! * cell);
    }
    ctx.fill();
  }
}
