import './style.css';
import { canvasSize } from './render/canvas-size';
import { drawLanding } from './render/landing';

const canvas = document.querySelector<HTMLCanvasElement>('#stage');
const ctx = canvas?.getContext('2d');
if (!canvas || !ctx) throw new Error('canvas #stage is not available');

function redraw(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): void {
  const { clientWidth, clientHeight } = canvas;
  const size = canvasSize(clientWidth, clientHeight, window.devicePixelRatio);
  if (size.width === 0 || size.height === 0) return;
  canvas.width = size.width;
  canvas.height = size.height;
  ctx.setTransform(size.width / clientWidth, 0, 0, size.height / clientHeight, 0, 0);
  drawLanding(ctx, clientWidth, clientHeight);
}

window.addEventListener('resize', () => redraw(canvas, ctx));
redraw(canvas, ctx);
