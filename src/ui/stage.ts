/** The full-viewport canvas, sized to device pixels. */
import { canvasSize } from '../render/canvas-size';

export function sizeStage(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
): { width: number; height: number } {
  const { clientWidth: width, clientHeight: height } = canvas;
  const size = canvasSize(width, height, window.devicePixelRatio);
  if (size.width > 0 && size.height > 0) {
    canvas.width = size.width;
    canvas.height = size.height;
    ctx.setTransform(size.width / width, 0, 0, size.height / height, 0, 0);
  }
  return { width, height };
}
