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
  'wheel-t2': '#2b2b33',
  'wheel-t3': '#2b2b33',
  'motor-t2': '#53288c',
  'motor-t3': '#3b1a68',
  'battery-t1': '#3f9e4d',
  'battery-t2': '#3f9e4d',
  'battery-t3': '#3f9e4d',
  'spring-t1': '#8b96a8',
  'spring-t2': '#8b96a8',
  'spring-t3': '#8b96a8',
  'wing-t1': '#f08a24',
  'wing-t2': '#f08a24',
  'wing-t3': '#f08a24',
  'bumper-t1': '#2b2b33',
  'bumper-t2': '#2b2b33',
  'bumper-t3': '#2b2b33',
  'rocket-t1': '#c9ced8',
  'rocket-t2': '#c9ced8',
  'rocket-t3': '#c9ced8',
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

function shape(ctx: CanvasRenderingContext2D, colour: string, points: [number, number][]) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.fill();
}

/** One dot per tier, so the tiers can be told apart without colour. */
function pips(ctx: CanvasRenderingContext2D, tier: number, cx: number, y: number, cell: number) {
  for (let i = 0; i < tier; i++) {
    const x = cx + (i - (tier - 1) / 2) * cell * 0.25;
    disc(ctx, x, y, cell * 0.11, '#1d2733');
    disc(ctx, x, y, cell * 0.07, '#fff');
  }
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
    // One dot per tier, spread around the light hub; sized by the wheel, as a tray
    // picture shrinks the cell for a big one.
    for (let i = 0; i < part.tier; i++) {
      const at = (i / part.tier - 0.25) * Math.PI * 2;
      disc(ctx, cx + Math.cos(at) * r * 0.375, cy + Math.sin(at) * r * 0.375, r * 0.13, colour);
    }
    return;
  }

  if (part.kind === 'spring') {
    // A coil between two plates.
    box(ctx, left + 1, top + 1, width - 2, cell * 0.18, colour);
    box(ctx, left + 1, top + cell * 0.81, width - 2, cell * 0.18, colour);
    ctx.strokeStyle = '#1d2733';
    ctx.lineWidth = cell * 0.1;
    ctx.beginPath();
    for (let i = 0; i <= 5; i++) {
      ctx.lineTo(left + cell * (i % 2 === 0 ? 0.22 : 0.78), top + cell * (0.18 + i * 0.126));
    }
    ctx.stroke();
    pips(ctx, part.tier, cx, cy, cell);
    return;
  }

  if (part.kind === 'wing') {
    // A post and a slanted blade, over a base plate.
    const at = (x: number, y: number): [number, number] => [left + x * cell, top + y * cell];
    box(ctx, left + 1, top + cell * 0.8, width - 2, cell * 0.2 - 1, '#555b66');
    box(ctx, left + cell * 0.42, top + cell * 0.3, cell * 0.16, cell * 0.5, '#555b66');
    shape(ctx, colour, [at(0.02, 0.05), at(0.98, 0.3), at(0.98, 0.5), at(0.02, 0.4)]);
    pips(ctx, part.tier, cx, top + cell * 0.66, cell);
    return;
  }

  if (part.kind === 'bumper') {
    // Rubber, a cell taller with every tier: warning stripes at the ends of each cell and
    // one big dot in its middle, so the dots stay countable in a small tray picture.
    box(ctx, left + 1, top + 1, width - 2, height - 2, colour);
    for (let i = 0; i <= part.h; i++) {
      const from = Math.max(0, i - 0.09);
      const to = Math.min(part.h, i + 0.09);
      box(ctx, left + 1, top + from * cell, width - 2, (to - from) * cell, '#ffd23f');
    }
    for (let i = 0; i < part.tier; i++) disc(ctx, cx, top + (i + 0.5) * cell, cell * 0.24, '#fff');
    return;
  }

  if (part.kind === 'rocket') {
    // Nose to the right, the nozzle at the back.
    const at = (x: number, y: number): [number, number] => [left + x * cell, top + y * cell];
    shape(ctx, '#555b66', [at(0.02, 0.28), at(0.2, 0.36), at(0.2, 0.64), at(0.02, 0.72)]);
    box(ctx, left + cell * 0.18, top + cell * 0.25, cell * 0.55, cell * 0.5, colour);
    shape(ctx, '#e8553d', [at(0.72, 0.25), at(0.99, 0.5), at(0.72, 0.75)]);
    shape(ctx, '#e8553d', [at(0.18, 0.25), at(0.18, 0.02), at(0.45, 0.25)]);
    shape(ctx, '#e8553d', [at(0.18, 0.75), at(0.18, 0.98), at(0.45, 0.75)]);
    pips(ctx, part.tier, cx - cell * 0.04, cy, cell);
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
  // The seat has no tiers, and a starter part none yet.
  pips(ctx, part.tier, cx, top + height - cell * 0.14, cell);
}
