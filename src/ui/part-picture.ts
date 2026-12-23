/** A small canvas holding one part, for the tray and the Race button. */
import { PARTS, type PartId } from '../data/parts';
import { drawPart, overhang } from '../render/draw-part';

export function partPicture(id: PartId, width: number, height: number): HTMLCanvasElement {
  const part = PARTS[id];
  const canvas = document.createElement('canvas');
  const ratio = window.devicePixelRatio;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const extra = 2 * overhang(part);
    const cell = Math.min(width / (part.w + extra), height / (part.h + extra));
    ctx.scale(ratio, ratio);
    drawPart(ctx, part, (width - part.w * cell) / 2, (height - part.h * cell) / 2, cell);
  }
  return canvas;
}
