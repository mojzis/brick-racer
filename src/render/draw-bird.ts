/** The birds of a track: round and cross, with a wing that beats. */
import type { BirdView } from '../sim/birds';
import { toScreen, type Camera } from './camera';
import { outline } from './draw-part';
import { PALETTE } from './palette';

/** Beats of the wing per second, calm and scared. */
const BEATS_HZ = { calm: 2, scared: 5 };

/** `time_s` moves the wing. */
export function drawBird(ctx: CanvasRenderingContext2D, camera: Camera, bird: BirdView, time_s: number): void {
  const { bird: tones, gold, paper, ink } = PALETTE;
  const { x, y } = toScreen(camera, bird.x_m, bird.y_m);
  // A tenth of a metre.
  const u = camera.scale / 10;
  // No two birds beat together; the place also moves the wing while the clock stands still.
  const beat = Math.sin((time_s * BEATS_HZ[bird.scared ? 'scared' : 'calm'] + bird.x_m * 0.15) * 2 * Math.PI);

  const shape = (fill: string, edge: string, points: readonly (readonly [number, number])[]) => {
    ctx.beginPath();
    for (const [px, py] of points) ctx.lineTo(px * u, py * u);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.stroke();
  };
  const oval = (px: number, py: number, rx: number, ry: number, fill: string) => {
    ctx.beginPath();
    ctx.ellipse(px * u, py * u, rx * u, ry * u, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  };

  ctx.save();
  ctx.translate(x, y);
  // Drawn facing right.
  if (bird.left) ctx.scale(-1, 1);
  ctx.lineWidth = outline(camera.scale / 2);
  ctx.strokeStyle = tones.line;
  ctx.lineJoin = 'round';
  shape(tones.shade, tones.line, [[-3, -0.6], [-7, -2.2], [-6.2, 0], [-7, 1.6], [-3, 1.2]]);
  shape(gold.base, gold.line, [[4.2, -1.2], [7.4, 0.2], [4.2, 1.2]]);
  oval(0, 0, 5, 3.9, tones.base);
  ctx.strokeStyle = tones.line;
  ctx.stroke();
  oval(0.6, 1.7, 3, 1.6, tones.light);
  oval(2.6, -1, 1.3, 1.4, paper);
  oval(3.1, -0.8, 0.6, 0.7, ink);
  // The cross brow.
  ctx.beginPath();
  ctx.moveTo(1 * u, -3 * u);
  ctx.lineTo(4 * u, -1.8 * u);
  ctx.strokeStyle = tones.line;
  ctx.stroke();
  // The near wing, up and down from the shoulder.
  shape(tones.shade, tones.line, [[1, -0.4], [-0.8, -5.6 * beat - 0.6], [-4, -6.4 * beat], [-3, 0.4]]);
  ctx.restore();
}
