/**
 * The one drawing of each part: flat tones, lit from the top left, with an outline that stays
 * inside the footprint. Used by grid, ghost, tray, shop, Race button and race.
 */
import { GRID } from '../data/grid';
import type { Part } from '../data/parts';
import { PALETTE, tonesOf, type Tones } from './palette';

type Ctx = CanvasRenderingContext2D;

/** Stud height, in cells. */
const STUD = 0.18;

/** How far the drawing may reach outside the footprint, in cells. */
export function overhang(part: Readonly<Part>): number {
  return part.kind === 'wheel'
    ? Math.max(0, part.radius_m / GRID.cell_m - 0.5)
    : STUD;
}

/** Outline width, CSS px. */
export const outline = (cell: number) => Math.max(1, cell / 16);

function disc(ctx: Ctx, x: number, y: number, r: number, colour: string) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function box(ctx: Ctx, x: number, y: number, w: number, h: number, colour: string) {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w, h);
}

/**
 * A filled shape with its outline, `line` wide. The outline is centred on the points, so they
 * have to lie half of it inside the footprint.
 */
function shape(ctx: Ctx, fill: string, edge: string, line: number, points: [number, number][]) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = line;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/** A shaded block: outline, light top face, darker right and bottom edge. */
export function block(ctx: Ctx, x: number, y: number, w: number, h: number, cell: number, tones: Tones) {
  const line = outline(cell);
  const edge = Math.min(cell * 0.12, (h - 2 * line) / 3);
  ctx.fillStyle = tones.line;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, line * 1.5);
  ctx.fill();
  const [left, top, right, bottom] = [x + line, y + line, x + w - line, y + h - line];
  box(ctx, left, top, right - left, bottom - top, tones.base);
  box(ctx, left, top, right - left, edge, tones.light);
  box(ctx, left, bottom - edge, right - left, edge, tones.shade);
  box(ctx, right - edge * 0.8, top + edge, edge * 0.8, bottom - top - edge, tones.shade);
}

function studs(ctx: Ctx, left: number, top: number, count: number, cell: number, tones: Tones) {
  const line = outline(cell);
  const [w, h] = [cell * 0.5, cell * STUD];
  for (let i = 0; i < count; i++) {
    const x = left + (i + 0.25) * cell;
    box(ctx, x, top - h, w, h, tones.line);
    const inner = w - 2 * line;
    // Down onto the top edge of the block, so that the two are one piece.
    const [y, tall] = [top - h + line, h];
    box(ctx, x + line, y, inner, tall, tones.base);
    box(ctx, x + line, y, inner * 0.35, tall, tones.light);
    box(ctx, x + line + inner * 0.75, y, inner * 0.25, tall, tones.shade);
  }
}

/** One dot per tier, so the tiers can be told apart without colour. */
function pips(ctx: Ctx, tier: number, cx: number, y: number, cell: number) {
  for (let i = 0; i < tier; i++) {
    const x = cx + (i - (tier - 1) / 2) * cell * 0.25;
    disc(ctx, x, y, cell * 0.11, PALETTE.ink);
    disc(ctx, x, y, cell * 0.07, PALETTE.paper);
  }
}

/** `turn` is how far the canvas is rotated: the light on a wheel doesn't turn with it. */
function wheel(ctx: Ctx, part: Part & { kind: 'wheel' }, cx: number, cy: number, cell: number, turn: number) {
  const r = (part.radius_m / GRID.cell_m) * cell;
  const line = outline(cell);
  const { rubber, metal } = PALETTE;
  /** A band of the circle around the angle `at`, as seen on the screen. */
  const lit = (radius: number, width: number, at: number, colour: string) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, at - turn - 1, at - turn + 1);
    ctx.stroke();
  };
  const topLeft = -0.75 * Math.PI;
  const bottomRight = 0.25 * Math.PI;

  disc(ctx, cx, cy, r, rubber.line);
  disc(ctx, cx, cy, r - line, rubber.base);
  const band = r * 0.14;
  lit(r - line - band / 2, band, topLeft, rubber.light);
  lit(r - line - band / 2, band, bottomRight, rubber.shade);

  disc(ctx, cx, cy, r * 0.55, metal.base);
  lit(r * 0.52, r * 0.06, topLeft, metal.light);
  lit(r * 0.52, r * 0.06, bottomRight, metal.shade);
  // A square nut shows the spin of a wheel without dots; beside dots it would look like one more.
  const nut = part.tier === 0 ? r * 0.28 : 0;
  box(ctx, cx - nut / 2, cy - nut / 2, nut, nut, metal.line);
  // One dot per tier, spread around the light hub; sized by the wheel, as a tray
  // picture shrinks the cell for a big one.
  for (let i = 0; i < part.tier; i++) {
    const at = (i / part.tier - 0.25) * Math.PI * 2;
    disc(ctx, cx + Math.cos(at) * r * 0.375, cy + Math.sin(at) * r * 0.375, r * 0.13, rubber.base);
  }
}

/**
 * `left` and `top` are the footprint's top-left corner, `cell` the side of a cell. `turn` is the
 * angle the canvas has been rotated by, clockwise.
 */
export function drawPart(
  ctx: Ctx,
  part: Readonly<Part>,
  left: number,
  top: number,
  cell: number,
  turn = 0,
  /** A rocket that points up. */
  up = false,
): void {
  const width = part.w * cell;
  const height = part.h * cell;
  const cx = left + width / 2;
  const cy = top + height / 2;
  const line = outline(cell);
  const tones = tonesOf(part);
  const { metal, brick, gold, seat, ink } = PALETTE;
  const at = (x: number, y: number): [number, number] => [left + x * cell, top + y * cell];

  switch (part.kind) {
    case 'wheel':
      wheel(ctx, part, cx, cy, cell, turn);
      return;

    case 'spring': {
      // A coil between two plates.
      ctx.lineJoin = 'round';
      for (const [colour, wide] of [[tones.line, 0.17], [tones.light, 0.07]] as const) {
        ctx.strokeStyle = colour;
        ctx.lineWidth = cell * wide;
        ctx.beginPath();
        for (let i = 0; i <= 5; i++) ctx.lineTo(...at(i % 2 === 0 ? 0.2 : 0.8, 0.18 + i * 0.128));
        ctx.stroke();
      }
      block(ctx, left, top, width, cell * 0.22, cell, tones);
      block(ctx, left, top + cell * 0.78, width, cell * 0.22, cell, tones);
      pips(ctx, part.tier, cx, cy, cell);
      return;
    }

    case 'wing':
      // A post and a slanted blade, over a base plate.
      shape(ctx, metal.shade, metal.line, line, [at(0.43, 0.3), at(0.57, 0.3), at(0.57, 0.85), at(0.43, 0.85)]);
      block(ctx, left, top + cell * 0.78, width, cell * 0.22, cell, metal);
      shape(ctx, tones.base, tones.line, line, [at(0.05, 0.06), at(0.95, 0.28), at(0.95, 0.5), at(0.05, 0.42)]);
      ctx.lineWidth = cell * 0.07;
      for (const [colour, from, to] of [[tones.light, 0.14, 0.335], [tones.shade, 0.36, 0.43]] as const) {
        ctx.strokeStyle = colour;
        ctx.beginPath();
        ctx.moveTo(...at(0.1, from));
        ctx.lineTo(...at(0.9, to));
        ctx.stroke();
      }
      pips(ctx, part.tier, cx, top + cell * 0.63, cell);
      return;

    case 'bumper': {
      // Rubber, a cell taller with every tier: warning stripes at the ends of each cell and
      // one big dot in its middle, so the dots stay countable in a small tray picture.
      block(ctx, left, top, width, height, cell, tones);
      for (let i = 0; i <= part.h; i++) {
        const middle = Math.min(Math.max(i, 0.1), part.h - 0.1);
        const from = Math.max(line / cell, middle - 0.09);
        const to = Math.min(part.h - line / cell, middle + 0.09);
        const [y, tall] = [top + from * cell, (to - from) * cell];
        box(ctx, left + line, y, width - 2 * line, tall, gold.base);
        box(ctx, left + width - line - cell * 0.1, y, cell * 0.1, tall, gold.shade);
      }
      // The top face, under the first stripe.
      box(ctx, left + line, top + cell * 0.19, width - 2 * line, cell * 0.05, tones.light);
      for (let i = 0; i < part.tier; i++) {
        disc(ctx, cx, top + (i + 0.5) * cell, cell * 0.24, PALETTE.paper);
      }
      return;
    }

    case 'rocket':
      ctx.save();
      if (up) {
        ctx.translate(cx, cy);
        ctx.rotate(-Math.PI / 2);
        ctx.translate(-cx, -cy);
      }
      // Nose to the right, the nozzle at the back.
      shape(ctx, metal.shade, metal.line, line, [at(0.05, 0.3), at(0.22, 0.38), at(0.22, 0.62), at(0.05, 0.7)]);
      shape(ctx, brick.base, brick.line, line, [at(0.2, 0.3), at(0.2, 0.05), at(0.47, 0.3)]);
      shape(ctx, brick.shade, brick.line, line, [at(0.2, 0.7), at(0.2, 0.95), at(0.47, 0.7)]);
      block(ctx, left + cell * 0.17, top + cell * 0.22, cell * 0.57, cell * 0.56, cell, tones);
      shape(ctx, brick.base, brick.line, line, [at(0.73, 0.25), at(0.95, 0.5), at(0.73, 0.75)]);
      pips(ctx, part.tier, cx - cell * 0.05, cy, cell);
      ctx.restore();
      return;

    case 'seat':
      // The upper cell is the driver, not a block: seat back, body, head and helmet.
      block(ctx, left + cell * 0.04, top + cell * 0.42, cell * 0.22, cell * 0.62, cell, seat);
      shape(ctx, PALETTE.shirt, gold.line, line, [at(0.33, 0.72), at(0.76, 0.72), at(0.8, 1.02), at(0.29, 1.02)]);
      disc(ctx, cx, top + cell * 0.45, cell * 0.29, PALETTE.skinLine);
      disc(ctx, cx, top + cell * 0.45, cell * 0.29 - line, PALETTE.skin);
      ctx.beginPath();
      ctx.arc(cx, top + cell * 0.4, cell * 0.31, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fillStyle = brick.base;
      ctx.fill();
      ctx.strokeStyle = brick.line;
      ctx.lineWidth = line;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.strokeStyle = brick.light;
      ctx.lineWidth = cell * 0.08;
      ctx.beginPath();
      ctx.arc(cx, top + cell * 0.4, cell * 0.2, -0.9 * Math.PI, -0.55 * Math.PI);
      ctx.stroke();
      disc(ctx, cx + cell * 0.13, top + cell * 0.52, cell * 0.045, ink);
      block(ctx, left, top + cell, width, cell, cell, tones);
      return;

    case 'brick':
    case 'motor':
    case 'battery':
      block(ctx, left, top, width, height, cell, tones);
      studs(ctx, left, top, part.w, cell, tones);
      if (part.kind === 'motor') {
        // The axle's metal face.
        const y = top + cell * 0.46;
        disc(ctx, cx, y, cell * 0.28, metal.line);
        disc(ctx, cx, y, cell * 0.28 - line, metal.shade);
        disc(ctx, cx - cell * 0.02, y - cell * 0.02, cell * 0.25 - line, metal.base);
        disc(ctx, cx, y, cell * 0.1, metal.line);
      } else if (part.kind === 'battery') {
        // A lightning bolt.
        shape(ctx, PALETTE.bolt, tones.line, line, [
          at(0.58, 0.16), at(0.28, 0.54), at(0.46, 0.54), at(0.4, 0.84), at(0.72, 0.42), at(0.54, 0.42),
        ]);
      }
      // A starter part has none.
      pips(ctx, part.tier, cx, top + height - cell * 0.15, cell);
  }
}
