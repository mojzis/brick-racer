/** Draws the race: sky, ground, start wall, distance marks, finish flag and the car. */
import { GRID } from '../data/grid';
import type { Point } from '../sim/terrain';
import { findPart } from '../sim/geometry';
import type { PartView, RaceView } from '../sim/race';
import { toScreen, toWorld, type Camera } from './camera';
import { drawPart } from './draw-part';
import { drawFaded } from './faded';
import type { Rect } from './grid-geometry';
import { PALETTE } from './palette';
import type { TrackLook } from './track-look';

export interface Course {
  ground: readonly Point[];
  wall_height_m: number;
  /** Where distance 0 and the finish are. */
  start_x_m: number;
  length_m: number;
  look: TrackLook;
}

export interface DrawnCar {
  view: RaceView;
  /** `drawOrder` of its blueprint. */
  order: readonly number[];
}

/** How solid a computer car is drawn: the player's own stands out. */
const RIVAL_ALPHA = 0.4;
/** No part or flame is drawn farther than this from the part's middle, in cells. */
const REACH = 2;
const MARK_EVERY_M = 10;
/** Hills far away move at this share of the car's pace. */
const FAR = 0.3;

export function drawRace(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: Camera,
  course: Course,
  car: DrawnCar,
  rivals: readonly DrawnCar[] = [],
): void {
  ctx.fillStyle = course.look.sky;
  ctx.fillRect(0, 0, width, height);
  drawBackdrop(ctx, width, height, camera, course.look);
  drawMarks(ctx, width, camera, course);
  drawGround(ctx, width, height, camera, course);
  drawFinish(ctx, camera, course);
  if (rivals.length > 0) {
    drawFaded(ctx, RIVAL_ALPHA, boundsOf(camera, rivals), (layer) => {
      for (const rival of rivals) drawCar(layer, camera, rival);
    });
  }
  drawCar(ctx, camera, car);
}

/** Height of the ground under `x_m`. */
function groundAt(ground: readonly Point[], x_m: number): number {
  const next = ground.findIndex((p) => p.x >= x_m);
  if (next <= 0) return (next === 0 ? ground[0]! : ground.at(-1)!).y;
  const a = ground[next - 1]!;
  const b = ground[next]!;
  return a.y + ((b.y - a.y) * (x_m - a.x)) / (b.x - a.x);
}

/** What stands far behind: it scrolls slower than the ground. */
function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: Camera,
  { far, farColour }: TrackLook,
): void {
  const scroll = camera.left_m * camera.scale * FAR;
  const gap = width / 3;
  const base = height * 0.8;
  ctx.fillStyle = farColour;
  for (let i = Math.floor(scroll / gap) - 1; i * gap - scroll < width + gap; i++) {
    const x = i * gap - scroll;
    const size = gap * (i % 2 === 0 ? 0.55 : 0.4);
    ctx.beginPath();
    if (far === 'round') ctx.arc(x, base, size, Math.PI, Math.PI * 2);
    else if (far === 'peak') {
      ctx.moveTo(x - size, base);
      ctx.lineTo(x, base - size * 1.5);
      ctx.lineTo(x + size, base);
    } else {
      // A heap of crates and a tyre.
      ctx.rect(x - size, base - size * 0.5, size * 1.1, size * 0.5);
      ctx.rect(x - size * 0.6, base - size * 0.9, size * 0.5, size * 0.4);
      ctx.rect(x + size * 0.2, base - size * 0.3, size * 0.8, size * 0.3);
      ctx.moveTo(x + size * 0.85, base - size * 0.55);
      ctx.arc(x + size * 0.55, base - size * 0.55, size * 0.3, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.fillRect(0, base, width, height - base);
}

/** A post with the distance on it every 10 m, standing on the ground. */
function drawMarks(
  ctx: CanvasRenderingContext2D,
  width: number,
  camera: Camera,
  { ground, start_x_m, length_m }: Course,
): void {
  const from = Math.max(0, Math.floor((camera.left_m - start_x_m) / MARK_EVERY_M)) * MARK_EVERY_M;
  const size = camera.scale * 0.6;
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let at = from; at < length_m; at += MARK_EVERY_M) {
    const x_m = start_x_m + at;
    const foot = toScreen(camera, x_m, groundAt(ground, x_m));
    if (foot.x > width + size * 2) return;
    ctx.fillStyle = PALETTE.post;
    ctx.fillRect(foot.x - 2, foot.y - camera.scale * 2, 4, camera.scale * 2);
    ctx.fillStyle = PALETTE.paper;
    ctx.fillRect(foot.x - size, foot.y - camera.scale * 2.6, size * 2, size);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(String(at), foot.x, foot.y - camera.scale * 2.6 + size / 2);
  }
}

function drawGround(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: Camera,
  { ground, wall_height_m, look }: Course,
): void {
  const points = ground.map((p) => toScreen(camera, p.x, p.y));
  const first = points[0]!;
  const last = points.at(-1)!;
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    for (const p of points) ctx.lineTo(p.x, p.y);
  };
  trace();
  ctx.lineTo(last.x, height);
  ctx.lineTo(first.x, height);
  ctx.fillStyle = look.soil;
  ctx.fill();
  trace();
  ctx.strokeStyle = look.turf;
  ctx.lineWidth = camera.scale * 0.25;
  ctx.stroke();

  // Pebbles fixed to the ground show the motion on a flat stretch.
  ctx.fillStyle = look.pebble;
  const right = toWorld(camera, width, 0).x_m;
  for (let x_m = Math.ceil(Math.max(camera.left_m, ground[0]!.x)); x_m <= right; x_m++) {
    const at = toScreen(camera, x_m, groundAt(ground, x_m) - (x_m % 2 === 0 ? 0.5 : 1.1));
    ctx.fillRect(at.x, at.y, camera.scale * 0.3, camera.scale * 0.18);
  }

  // The wall behind the start, and everything behind it.
  if (first.x > 0) {
    const top = first.y - wall_height_m * camera.scale;
    ctx.fillStyle = PALETTE.wall;
    ctx.fillRect(0, top, first.x, height - top);
    ctx.fillStyle = PALETTE.wallLine;
    const row = camera.scale * 0.5;
    for (let i = 0; top + i * row < height; i++) ctx.fillRect(0, top + i * row, first.x, 2);
  }
}

/** A checkered flag on a pole. */
function drawFinish(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  { ground, start_x_m, length_m }: Course,
): void {
  const x_m = start_x_m + length_m;
  const foot = toScreen(camera, x_m, groundAt(ground, x_m));
  const cell = camera.scale * 0.4;
  const top = foot.y - camera.scale * 4;
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(foot.x - 3, top, 6, foot.y - top);
  for (let x = 0; x < 5; x++) {
    for (let y = 0; y < 3; y++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.ink : PALETTE.paper;
      ctx.fillRect(foot.x + x * cell, top + y * cell, cell, cell);
    }
  }
}

/** An area with every part and flame of these cars in it. */
function boundsOf(camera: Camera, cars: readonly DrawnCar[]): Rect {
  const around = REACH * GRID.cell_m * camera.scale;
  const at = cars.flatMap(({ view }) => view.parts.map((p) => toScreen(camera, p.x_m, p.y_m)));
  const [xs, ys] = [at.map((p) => p.x), at.map((p) => p.y)];
  const [left, top] = [Math.min(...xs) - around, Math.min(...ys) - around];
  return {
    left,
    top,
    width: Math.max(...xs) + around - left,
    height: Math.max(...ys) + around - top,
  };
}

/** Each part rotated about its centre, one over the other as in the garage. */
function drawCar(ctx: CanvasRenderingContext2D, camera: Camera, { view, order }: DrawnCar): void {
  const cell = GRID.cell_m * camera.scale;
  const byIndex: PartView[] = [];
  for (const part of view.parts) byIndex[part.index] = part;
  for (const index of order) {
    const placed = byIndex[index]!;
    const part = findPart(placed.id)!;
    const { x, y } = toScreen(camera, placed.x_m, placed.y_m);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-placed.angle_rad);
    drawPart(ctx, part, (-part.w * cell) / 2, (-part.h * cell) / 2, cell, -placed.angle_rad);
    ctx.restore();
  }
  // On top of every part, so that no neighbour hides a flame.
  for (const rocket of view.parts) {
    if (rocket.burning) drawFlame(ctx, camera, rocket);
  }
}

/** Out of the back of a rocket, flickering with the sim time. */
function drawFlame(ctx: CanvasRenderingContext2D, camera: Camera, rocket: PartView): void {
  const cell = GRID.cell_m * camera.scale;
  const { x, y } = toScreen(camera, rocket.x_m, rocket.y_m);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-rocket.angle_rad);
  const length = Math.floor(rocket.x_m * 7) % 2 === 0 ? 1.4 : 1.1;
  for (const [colour, size] of [
    [PALETTE.flame, 1],
    [PALETTE.bolt, 0.55],
  ] as const) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(-cell * 0.45, -cell * 0.28 * size);
    ctx.lineTo(-cell * (0.45 + length * size), 0);
    ctx.lineTo(-cell * 0.45, cell * 0.28 * size);
    ctx.fill();
  }
  ctx.restore();
}
