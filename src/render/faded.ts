/** Draws something pale: as one picture, so that nothing under its top layer shows through. */
import type { Rect } from './grid-geometry';

type Ctx = CanvasRenderingContext2D;

/** Kept between frames, and as large as the canvas it is for. */
let layer: Ctx | null = null;

/**
 * `draw` paints opaque on the context it gets, in the coordinates of `ctx`, and only inside
 * `bounds`: only that area is cleared and copied.
 */
export function drawFaded(ctx: Ctx, alpha: number, bounds: Rect, draw: (ctx: Ctx) => void): void {
  layer ??= document.createElement('canvas').getContext('2d');
  if (!layer) return;
  const { canvas } = layer;
  const { width, height } = ctx.canvas;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  // The area in whole device px, inside the canvas.
  const now = ctx.getTransform();
  const from = now.transformPoint({ x: bounds.left, y: bounds.top });
  const to = now.transformPoint({ x: bounds.left + bounds.width, y: bounds.top + bounds.height });
  const [x, y] = [Math.max(0, Math.floor(from.x)), Math.max(0, Math.floor(from.y))];
  const w = Math.min(width, Math.ceil(to.x)) - x;
  const h = Math.min(height, Math.ceil(to.y)) - y;
  if (w <= 0 || h <= 0) return;

  layer.setTransform(1, 0, 0, 1, 0, 0);
  layer.clearRect(x, y, w, h);
  layer.setTransform(now);
  draw(layer);

  ctx.save();
  // Device pixel on device pixel.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = alpha;
  ctx.drawImage(canvas, x, y, w, h, x, y, w, h);
  ctx.restore();
}
