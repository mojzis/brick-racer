/** The landmarks of the last three tracks; `u` is the screen's height, `foot` where the layers end. */
import type { Lit } from './track-look';

type Ctx = CanvasRenderingContext2D;
type Colours = Lit & { shade: string };
type Points = readonly (readonly [dx: number, y: number])[];

const face = (ctx: Ctx, x: number, u: number, colour: string, points: Points) => {
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (const [dx, y] of points) ctx.lineTo(x + dx * u, y * u);
  ctx.fill();
};
const disc = (ctx: Ctx, x: number, y: number, r: number, colour: string) => {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
};

export function lighthouse(ctx: Ctx, x: number, u: number, foot: number, { light, base, shade }: Colours): void {
  // A rock, a tower that narrows, its stripes, the lamp under a roof.
  face(ctx, x, u, shade, [[-0.17, foot], [-0.12, 0.6], [0.02, 0.57], [0.13, 0.61], [0.18, foot]]);
  const half = (y: number) => 0.032 + (y - 0.2) * 0.07;
  const ring = (colour: string, from: number, to: number, left = -1, right = 1) =>
    face(ctx, x, u, colour, [
      [left * half(from), from], [right * half(from), from], [right * half(to), to], [left * half(to), to],
    ]);
  ring(light, 0.2, 0.6);
  for (const y of [0.26, 0.38, 0.5]) ring(base, y, y + 0.06);
  ring(shade, 0.2, 0.6, 0.55, 1);
  face(ctx, x, u, shade, [[-0.05, 0.185], [0.05, 0.185], [0.05, 0.2], [-0.05, 0.2]]);
  face(ctx, x, u, light, [[-0.026, 0.13], [0.026, 0.13], [0.026, 0.186], [-0.026, 0.186]]);
  face(ctx, x, u, base, [[-0.042, 0.133], [0, 0.085], [0.042, 0.133]]);
}

export function volcano(ctx: Ctx, x: number, u: number, foot: number, { light, base, shade }: Colours): void {
  for (const [dx, y, r] of [[0.01, 0.2, 0.034], [0.05, 0.14, 0.045], [0.11, 0.09, 0.055]] as const) {
    disc(ctx, x + dx * u, y * u, r * u, shade);
    disc(ctx, x + (dx - 0.006) * u, (y - 0.006) * u, r * u * 0.86, base);
  }
  face(ctx, x, u, base, [[-0.34, foot], [-0.15, 0.42], [-0.07, 0.25], [0.07, 0.25], [0.15, 0.42], [0.34, foot]]);
  face(ctx, x, u, shade, [[0.02, 0.25], [0.07, 0.25], [0.15, 0.42], [0.34, foot], [0.1, foot], [0.06, 0.42]]);
  // What glows: the rim, and two streams.
  face(ctx, x, u, light, [
    [-0.072, 0.25], [0.072, 0.25], [0.08, 0.275], [0.045, 0.28], [0.04, 0.37], [0.022, 0.37], [0.018, 0.285],
    [-0.02, 0.285], [-0.045, 0.46], [-0.068, 0.46], [-0.05, 0.28], [-0.082, 0.275],
  ]);
}

export function balloon(ctx: Ctx, x: number, u: number, _foot: number, { light, base, shade }: Colours): void {
  const [y, r] = [0.2, 0.125];
  /** The envelope: a ball that runs out to the basket, `wide` as a share of its width. */
  const envelope = (colour: string, wide: number) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(x, y * u, r * u * wide, r * u, 0, 0, Math.PI * 2);
    ctx.fill();
    face(ctx, x, u, colour, [[-r * 0.85 * wide, y + r * 0.5], [r * 0.85 * wide, y + r * 0.5], [0.03 * wide, y + 0.18], [-0.03 * wide, y + 0.18]]);
  };
  envelope(shade, 1);
  envelope(base, 0.86);
  envelope(light, 0.45);
  envelope(base, 0.14);
  // Ropes and basket.
  for (const side of [-1, 1]) {
    face(ctx, x, u, shade, [[side * 0.028, y + 0.18], [side * 0.022, y + 0.18], [side * 0.02, y + 0.215], [side * 0.026, y + 0.215]]);
  }
  face(ctx, x, u, shade, [[-0.03, y + 0.212], [0.03, y + 0.212], [0.025, y + 0.255], [-0.025, y + 0.255]]);
  face(ctx, x, u, light, [[-0.03, y + 0.212], [0.03, y + 0.212], [0.029, y + 0.222], [-0.029, y + 0.222]]);
}
