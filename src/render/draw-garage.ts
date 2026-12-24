/** Draws the build grid with the parts on it. */
import { GRID } from '../data/grid';
import { findPart, type Blueprint } from '../sim/geometry';
import { drawOrder } from './draw-order';
import { drawPart } from './draw-part';
import { drawFaded } from './faded';
import { footprintRect, type Footprint, type GridLayout, type Rect } from './grid-geometry';
import type { Pose } from './motion';
import { PALETTE } from './palette';

/** How solid a dragged part is at the place it comes from. */
const ORIGIN_ALPHA = 0.25;
/** Radius of the round signs, at least: they have to be told apart on the smallest cells too. */
const MIN_SIGN_PX = 7;

export interface GarageView {
  blueprint: Blueprint;
  /** Indices into the blueprint. */
  loose: readonly number[];
  /** Index of the part being dragged; its origin is drawn faded. */
  dragging: number | null;
  /** Cells the dragged part would take. */
  target: (Footprint & { allowed: boolean }) | null;
  /** The part that is snapping in or wobbling, and how. */
  moving: ({ index: number } & Pose) | null;
}

export function drawGarage(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  layout: GridLayout,
  /** Nothing but the sky is drawn outside it. */
  visible: Rect,
  view: GarageView,
): void {
  ctx.fillStyle = PALETTE.sky;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  clipTo(ctx, visible);
  drawGrid(ctx, layout);

  const draw = (index: number) => {
    const placed = view.blueprint.parts[index]!;
    const part = findPart(placed.id);
    if (!part) return;
    const r = footprintRect(layout, { ...placed, w: part.w, h: part.h });
    const paint = (on: CanvasRenderingContext2D) => drawPart(on, part, r.left, r.top, layout.cell);
    if (index === view.dragging) drawFaded(ctx, ORIGIN_ALPHA, grown(r, layout.cell), paint);
    else paint(ctx);
    if (view.loose.includes(index)) markLoose(ctx, r, layout.cell);
  };
  const { moving } = view;
  for (const index of drawOrder(view.blueprint)) if (index !== moving?.index) draw(index);
  // Over its neighbours, while it is larger or beside its place.
  if (moving) drawMoving(ctx, layout, view.blueprint, moving, draw);

  if (view.target) markTarget(ctx, layout, visible, view.target);
  ctx.restore();
}

export function clipTo(ctx: CanvasRenderingContext2D, r: Rect): void {
  ctx.beginPath();
  ctx.rect(r.left, r.top, r.width, r.height);
  ctx.clip();
}

/** With room for studs and big wheels around the footprint. */
const grown = ({ left, top, width, height }: Rect, by: number): Rect => ({
  left: left - by,
  top: top - by,
  width: width + 2 * by,
  height: height + 2 * by,
});

function drawMoving(
  ctx: CanvasRenderingContext2D,
  layout: GridLayout,
  blueprint: Blueprint,
  { index, scale, shift }: { index: number } & Pose,
  draw: (index: number) => void,
): void {
  const placed = blueprint.parts[index];
  const part = placed && findPart(placed.id);
  if (!part) return;
  const r = footprintRect(layout, { ...placed, w: part.w, h: part.h });
  const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
  ctx.save();
  ctx.translate(x + shift * layout.cell, y);
  ctx.scale(scale, scale);
  ctx.translate(-x, -y);
  draw(index);
  ctx.restore();
}

function drawGrid(ctx: CanvasRenderingContext2D, { left, top, cell }: GridLayout): void {
  const width = GRID.width * cell;
  const height = GRID.height * cell;
  ctx.fillStyle = PALETTE.grid;
  ctx.fillRect(left, top, width, height);
  ctx.fillStyle = PALETTE.gridLine;
  for (let x = 0; x <= GRID.width; x++) ctx.fillRect(left + x * cell, top, 1, height);
  for (let y = 0; y <= GRID.height; y++) ctx.fillRect(left, top + y * cell, width + 1, 1);
}

function stroke(
  ctx: CanvasRenderingContext2D,
  r: Rect,
  colour: string,
  line: number,
  dash: number[],
): void {
  ctx.strokeStyle = colour;
  ctx.lineWidth = line;
  ctx.setLineDash(dash);
  ctx.strokeRect(r.left, r.top, r.width, r.height);
  ctx.setLineDash([]);
}

/** A round sign with "!", "✓" or "✗", centred on a point. */
function badge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  colour: string,
  sign: string,
): void {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.paper;
  ctx.font = `bold ${r * 1.5}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sign, x, y);
}

function markLoose(ctx: CanvasRenderingContext2D, r: Rect, cell: number): void {
  ctx.fillStyle = PALETTE.veil;
  ctx.fillRect(r.left, r.top, r.width, r.height);
  stroke(ctx, r, PALETTE.stop.base, 3, [cell * 0.2, cell * 0.12]);
  badge(ctx, r.left + r.width / 2, r.top + r.height / 2, Math.max(cell * 0.24, MIN_SIGN_PX), PALETTE.stop.base, '!');
}

/** Allowed: solid outline and a tick. Refused: dashed outline and a cross. */
export function markTarget(
  ctx: CanvasRenderingContext2D,
  layout: GridLayout,
  visible: Rect,
  target: NonNullable<GarageView['target']>,
): void {
  const { cell } = layout;
  const { allowed } = target;
  const r = footprintRect(layout, target);
  const colour = allowed ? PALETTE.go.base : PALETTE.stop.base;
  stroke(ctx, r, colour, 4, allowed ? [] : [cell * 0.2, cell * 0.15]);
  // On the corner, but never cut by the edge of what is visible.
  const size = Math.max(cell * 0.3, MIN_SIGN_PX);
  const x = Math.min(r.left + r.width, visible.left + visible.width - size);
  const y = Math.max(r.top, visible.top + size);
  badge(ctx, x, y, size, colour, allowed ? '✓' : '✗');
}
