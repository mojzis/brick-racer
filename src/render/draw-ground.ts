/** The track itself: ground, the wall behind the start, distance marks and the finish flag. */
import { ledgesOf, type Point } from '../sim/terrain';
import { toScreen, toWorld, type Camera } from './camera';
import { block, outline } from './draw-part';
import { firstFrom, groundAt, overGap } from './ground-line';
import { PALETTE } from './palette';
import type { TrackLook } from './track-look';

type Ctx = CanvasRenderingContext2D;

export interface Course {
  ground: readonly Point[];
  wall_height_m: number;
  /** Where distance 0 and the finish are. */
  start_x_m: number;
  length_m: number;
  look: TrackLook;
}

const MARK_EVERY_M = 10;
/** How high over the ground a mark's sign begins: over most cars that pass it. */
const SIGN_M = 2.8;
/** Distance and battery reach down to here at the top centre (`#hud` in `style.css`), CSS px. */
const HUD_BOTTOM_PX = 76;
/** The number stays readable behind the zoomed-out camera of a big car, CSS px. */
const MIN_NUMBER_PX = 11;
/** Thickness of the surface, and of its lit top and dark lower edge. */
const TURF_M = { all: 0.3, light: 0.08, shade: 0.06 };
/** The dark band, as a share of the screen's height. */
const BAND = 0.07;
/** Width of the lit or dark edge of the soil at a gap. */
const FACE_M = 0.16;
/** One pebble per metre: how deep, how far from its metre, how big. They repeat. */
const PEBBLES = [
  [0.62, 0.1, 0.13], [1.25, 0.4, 0.17], [0.9, -0.2, 0.1], [1.8, 0.3, 0.15], [0.7, 0.2, 0.16],
  [1.45, -0.1, 0.11], [2.3, 0.1, 0.18],
] as const;

export function drawGround(
  ctx: Ctx,
  width: number,
  height: number,
  camera: Camera,
  { ground, wall_height_m, look }: Course,
): void {
  // Only what is on the screen, and one point more on each side.
  const [left_m, right_m] = [camera.left_m, toWorld(camera, width, 0).x_m];
  const from = Math.max(0, firstFrom(ground, left_m) - 1);
  const seen = ground.slice(from, firstFrom(ground, right_m) + 1);
  // A ledge of which only a rim is left lies beside the screen.
  const ledges = ledgesOf(seen)
    .filter((ledge) => ledge.length > 1)
    .map((ledge) => ({
      points: ledge.map((p) => toScreen(camera, p.x, p.y)),
      // Where the soil ends in a cliff.
      cliffs: { left: ledge[0] !== seen[0] || ground[from - 1]?.gap === true, right: ledge.at(-1)!.gap === true },
    }));
  const start = toScreen(camera, ground[0]!.x, ground[0]!.y);

  /** From `from` px under the line down to `to` px under it, or to the bottom of the screen. */
  const fill = (colour: string, from: number, to = Infinity) => {
    ctx.fillStyle = colour;
    for (const { points } of ledges) {
      ctx.beginPath();
      for (const p of points) ctx.lineTo(p.x, p.y + from);
      if (to === Infinity) {
        ctx.lineTo(points.at(-1)!.x, height);
        ctx.lineTo(points[0]!.x, height);
      } else {
        for (let i = points.length - 1; i >= 0; i--) ctx.lineTo(points[i]!.x, points[i]!.y + to);
      }
      ctx.fill();
    }
  };

  if (ledges.length > 0) {
    const m = camera.scale;
    // The soil lies under the whole surface, so that no seam shows.
    fill(look.soil, (TURF_M.all / 2) * m);
    drawPebbles(ctx, camera, ground, look, left_m, right_m);
    fill(look.turf.shade, 0, TURF_M.all * m);
    fill(look.turf.base, 0, (TURF_M.all - TURF_M.shade) * m);
    fill(look.turf.light, 0, TURF_M.light * m);

    // Never over the surface, however low it lies.
    const band = height * (1 - BAND);
    ctx.fillStyle = look.deep;
    for (const { points } of ledges) {
      ctx.beginPath();
      for (const p of points) ctx.lineTo(p.x, Math.max(p.y + TURF_M.all * m, band));
      ctx.lineTo(points.at(-1)!.x, height);
      ctx.lineTo(points[0]!.x, height);
      ctx.fill();
    }
    // The sides of the gaps: light from the left on the far one, shade on the near one.
    for (const { points, cliffs } of ledges) {
      const [first, last] = [points[0]!, points.at(-1)!];
      const w = FACE_M * m;
      if (cliffs.left) {
        ctx.fillStyle = look.pebble.light;
        ctx.fillRect(first.x, first.y + TURF_M.all * m, w, height);
      }
      if (cliffs.right) {
        ctx.fillStyle = look.deep;
        ctx.fillRect(last.x - w, last.y + TURF_M.all * m, w, height);
      }
    }
  }
  if (start.x > 0) drawWall(ctx, height, camera, start, wall_height_m);
}

/** Fixed to the ground: they show the motion on a flat stretch. */
function drawPebbles(
  ctx: Ctx,
  camera: Camera,
  ground: readonly Point[],
  { pebble }: TrackLook,
  left_m: number,
  right_m: number,
): void {
  const from = Math.ceil(Math.max(left_m - 1, ground[0]!.x + 1));
  for (const [colour, size, shift] of [[pebble.base, 1, 0], [pebble.light, 0.55, -0.25]] as const) {
    ctx.beginPath();
    for (let metre = from; metre <= right_m + 1; metre++) {
      const n = PEBBLES.length;
      const [deep, aside, r_m] = PEBBLES[((metre % n) + n) % n]!;
      // Whole ones only, clear of the edge.
      const room = r_m + FACE_M;
      if (overGap(ground, metre + aside - room) || overGap(ground, metre + aside + room)) continue;
      const at = toScreen(camera, metre + aside, groundAt(ground, metre + aside) - deep);
      const r = r_m * camera.scale;
      const [x, y] = [at.x + shift * r, at.y + shift * r * 0.7];
      ctx.moveTo(x + r * size, y);
      ctx.ellipse(x, y, r * size, r * size * 0.7, 0, 0, Math.PI * 2);
    }
    ctx.fillStyle = colour;
    ctx.fill();
  }
}

/** Courses of blocks behind the start, and everything behind them. */
function drawWall(
  ctx: Ctx,
  height: number,
  camera: Camera,
  foot: { x: number; y: number },
  wall_height_m: number,
): void {
  const { light, base, shade, line } = PALETTE.wall;
  const top = foot.y - wall_height_m * camera.scale;
  const row = camera.scale * 0.5;
  const joint = outline(row);
  ctx.fillStyle = base;
  ctx.fillRect(0, top, foot.x, height - top);
  // Only the courses on the screen.
  for (let i = Math.max(0, Math.floor(-top / row)); top + i * row < height; i++) {
    const y = top + i * row;
    ctx.fillStyle = light;
    ctx.fillRect(0, y, foot.x, row * 0.2);
    ctx.fillStyle = shade;
    ctx.fillRect(0, y + row * 0.85, foot.x, row * 0.15);
    ctx.fillStyle = line;
    ctx.fillRect(0, y, foot.x, joint);
    for (let x = foot.x - row * (i % 2 === 0 ? 2 : 1); x > 0; x -= row * 2) {
      ctx.fillRect(x, y, joint, row);
    }
  }
  ctx.fillRect(foot.x - joint, top, joint, height - top);
}

/** Height of a mark's number and sign, CSS px. */
export const markSize = (scale: number): number => Math.max(scale * 0.6, MIN_NUMBER_PX);

/** Width of a sign's outline. */
const edgeOf = (scale: number): number => Math.max(1.5, scale * 0.04);

/** Where the plate of a sign begins, CSS px: at its height over the foot, or lower to clear the HUD. */
export const signTop = (foot_y: number, scale: number): number =>
  Math.max(foot_y - scale * SIGN_M - markSize(scale), HUD_BOTTOM_PX + 2 + edgeOf(scale));

/** Half the width of a post. */
const POST_M = 0.08;

/** Whether a sign's post has ground to stand on: none is over a gap. */
export const carriesSign = (ground: readonly Point[], x_m: number): boolean =>
  !overGap(ground, x_m - POST_M) && !overGap(ground, x_m + POST_M);

/** Air between the ground and a plate that had to slide down. */
const SIGN_ROOM_M = 0.3;

/**
 * Whether a sign can be read: on a climb the plate, pushed down to clear the HUD, would sink into
 * the ground. One at its own height always can.
 */
export function hasRoom(ground: readonly Point[], camera: Camera, x_m: number): boolean {
  const { scale } = camera;
  const [size, edge] = [markSize(scale), edgeOf(scale)];
  const foot_y = toScreen(camera, x_m, groundAt(ground, x_m)).y;
  const top = signTop(foot_y, scale);
  if (top <= foot_y - scale * SIGN_M - size) return true;
  const half_m = (size + edge) / scale;
  const highest_m = Math.max(...[-half_m, 0, half_m].map((aside) => groundAt(ground, x_m + aside)));
  return top + size + edge <= toScreen(camera, x_m, highest_m + SIGN_ROOM_M).y;
}

/** A post with the distance on it every 10 m, standing on the ground. */
export function drawMarks(
  ctx: Ctx,
  width: number,
  camera: Camera,
  { ground, start_x_m, length_m }: Course,
): void {
  const m = camera.scale;
  const from = Math.max(0, Math.floor((camera.left_m - start_x_m) / MARK_EVERY_M)) * MARK_EVERY_M;
  const size = markSize(m);
  const edge = edgeOf(m);
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (let at = from; at < length_m; at += MARK_EVERY_M) {
    const x_m = start_x_m + at;
    const foot = toScreen(camera, x_m, groundAt(ground, x_m));
    if (foot.x > width + size * 2) return;
    if (!carriesSign(ground, x_m) || !hasRoom(ground, camera, x_m)) continue;
    const [left, top] = [foot.x - size, signTop(foot.y, m)];
    // It ends behind the sign, also where that has slid down.
    const post = top + size - m * 0.1;
    block(ctx, foot.x - m * POST_M, post, 2 * m * POST_M, foot.y + m * 0.1 - post, m / 2, PALETTE.post);
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.roundRect(left - edge, top - edge, 2 * (size + edge), size + 2 * edge, m * 0.1);
    ctx.fill();
    ctx.fillStyle = PALETTE.metal.base;
    ctx.fillRect(left, top, size * 2, size);
    ctx.fillStyle = PALETTE.paper;
    ctx.fillRect(left, top, size * 2 - edge, size - edge);
    ctx.fillStyle = PALETTE.ink;
    // By the digits themselves: the middle of the font lies below theirs.
    const { actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } = ctx.measureText(String(at));
    ctx.fillText(String(at), foot.x, top + (size + up - down) / 2);
  }
}

/** Height of the finish flag's pole. */
export const FLAG_M = 4;

/** A checkered flag on a pole. */
export function drawFinish(
  ctx: Ctx,
  camera: Camera,
  { ground, start_x_m, length_m }: Course,
): void {
  const m = camera.scale;
  const x_m = start_x_m + length_m;
  const foot = toScreen(camera, x_m, groundAt(ground, x_m));
  const cell = m * 0.4;
  const top = foot.y - m * FLAG_M;
  const line = outline(m);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(foot.x, top - line, 5 * cell + line, 3 * cell + 2 * line);
  for (let x = 0; x < 5; x++) {
    for (let y = 0; y < 3; y++) {
      if ((x + y) % 2 === 0) continue;
      ctx.fillStyle = PALETTE.metal.base;
      ctx.fillRect(foot.x + x * cell, top + y * cell, cell, cell);
      ctx.fillStyle = PALETTE.paper;
      ctx.fillRect(foot.x + x * cell, top + y * cell, cell * 0.85, cell * 0.85);
    }
  }
  block(ctx, foot.x - m * 0.09, top - m * 0.12, m * 0.18, m * (FLAG_M + 0.12), m / 2, PALETTE.metal);
}
