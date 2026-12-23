/** Draws the build grid, and the built car on flat ground for the race stub. */
import { GRID } from '../data/grid';
import { findPart, type Blueprint } from '../sim/geometry';
import { drawPart } from './draw-part';
import { footprintRect, type Footprint, type GridLayout, type Rect } from './grid-geometry';

export interface GarageView {
  blueprint: Blueprint;
  /** Indices into the blueprint. */
  loose: readonly number[];
  /** Index of the part being dragged; its origin is drawn faded. */
  dragging: number | null;
  /** Cells the dragged part would take. */
  target: (Footprint & { allowed: boolean }) | null;
}

const SKY = '#9fd8f0';

export function drawGarage(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  layout: GridLayout,
  view: GarageView,
): void {
  ctx.fillStyle = SKY;
  ctx.fillRect(0, 0, width, height);
  drawGrid(ctx, layout);

  view.blueprint.parts.forEach((placed, index) => {
    const part = findPart(placed.id);
    if (!part) return;
    const r = footprintRect(layout, { ...placed, w: part.w, h: part.h });
    ctx.globalAlpha = index === view.dragging ? 0.25 : 1;
    drawPart(ctx, part, r.left, r.top, layout.cell);
    ctx.globalAlpha = 1;
    if (view.loose.includes(index)) markLoose(ctx, r, layout.cell);
  });

  if (view.target) markTarget(ctx, footprintRect(layout, view.target), layout.cell, view.target.allowed);
}

function drawGrid(ctx: CanvasRenderingContext2D, { left, top, cell }: GridLayout): void {
  const width = GRID.width * cell;
  const height = GRID.height * cell;
  ctx.fillStyle = '#e8f4fa';
  ctx.fillRect(left, top, width, height);
  ctx.fillStyle = '#9bbccd';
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
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${r * 1.5}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sign, x, y);
}

function markLoose(ctx: CanvasRenderingContext2D, r: Rect, cell: number): void {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fillRect(r.left, r.top, r.width, r.height);
  stroke(ctx, r, '#b3001b', 3, [cell * 0.2, cell * 0.12]);
  badge(ctx, r.left + r.width / 2, r.top + r.height / 2, cell * 0.24, '#b3001b', '!');
}

/** Allowed: solid outline and a tick. Refused: dashed outline and a cross. */
function markTarget(
  ctx: CanvasRenderingContext2D,
  r: Rect,
  cell: number,
  allowed: boolean,
): void {
  const colour = allowed ? '#0b6b2b' : '#b3001b';
  stroke(ctx, r, colour, 4, allowed ? [] : [cell * 0.2, cell * 0.15]);
  badge(ctx, r.left + r.width, r.top, cell * 0.3, colour, allowed ? '✓' : '✗');
}

/** The car centred on flat ground. */
export function drawRaceStub(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  blueprint: Blueprint,
): void {
  const placed = blueprint.parts.flatMap((p) => {
    const part = findPart(p.id);
    return part ? [{ part, x: p.x, y: p.y }] : [];
  });
  const minX = Math.min(...placed.map((p) => p.x));
  const maxX = Math.max(...placed.map((p) => p.x + p.part.w));
  const minY = Math.min(...placed.map((p) => p.y));
  const cell = Math.floor(Math.min(width / (GRID.width + 2), height / (GRID.height + 3)));
  const groundTop = Math.round(height * 0.8);

  ctx.fillStyle = SKY;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#5cb85c';
  ctx.fillRect(0, groundTop, width, height - groundTop);
  const left = (width - (maxX - minX) * cell) / 2;
  for (const { part, x, y } of placed) {
    const top = groundTop - (y - minY + part.h) * cell;
    drawPart(ctx, part, left + (x - minX) * cell, top, cell);
  }
}
