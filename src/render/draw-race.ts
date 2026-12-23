/** Draws the race: sky, ground, start wall, distance marks, finish flag and the car. */
import { GRID } from '../data/grid';
import type { Point } from '../sim/terrain';
import { findPart } from '../sim/geometry';
import type { PartView, RaceView } from '../sim/race';
import { toScreen, toWorld, type Camera } from './camera';
import { drawPart } from './draw-part';

export interface Course {
  ground: readonly Point[];
  wall_height_m: number;
  /** Where distance 0 and the finish are. */
  start_x_m: number;
  length_m: number;
}

const SKY = '#9fd8f0';
const MARK_EVERY_M = 10;
/** Hills far away move at this share of the car's pace. */
const FAR = 0.3;

export function drawRace(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: Camera,
  course: Course,
  view: RaceView,
): void {
  ctx.fillStyle = SKY;
  ctx.fillRect(0, 0, width, height);
  drawHills(ctx, width, height, camera);
  drawMarks(ctx, width, camera, course);
  drawGround(ctx, width, height, camera, course);
  drawFinish(ctx, camera, course);
  drawCar(ctx, camera, view);
}

/** Height of the ground under `x_m`. */
function groundAt(ground: readonly Point[], x_m: number): number {
  const next = ground.findIndex((p) => p.x >= x_m);
  if (next <= 0) return (next === 0 ? ground[0]! : ground.at(-1)!).y;
  const a = ground[next - 1]!;
  const b = ground[next]!;
  return a.y + ((b.y - a.y) * (x_m - a.x)) / (b.x - a.x);
}

function drawHills(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: Camera,
): void {
  const scroll = camera.left_m * camera.scale * FAR;
  const gap = width / 3;
  ctx.fillStyle = '#b9e3c6';
  for (let i = Math.floor(scroll / gap) - 1; i * gap - scroll < width + gap; i++) {
    ctx.beginPath();
    const radius = gap * (i % 2 === 0 ? 0.55 : 0.4);
    ctx.arc(i * gap - scroll, height * 0.8, radius, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillRect(0, height * 0.8, width, height * 0.2);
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
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(foot.x - 2, foot.y - camera.scale * 2, 4, camera.scale * 2);
    ctx.fillStyle = '#fff';
    ctx.fillRect(foot.x - size, foot.y - camera.scale * 2.6, size * 2, size);
    ctx.fillStyle = '#1d2733';
    ctx.fillText(String(at), foot.x, foot.y - camera.scale * 2.6 + size / 2);
  }
}

function drawGround(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: Camera,
  { ground, wall_height_m }: Course,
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
  ctx.fillStyle = '#a9713f';
  ctx.fill();
  trace();
  ctx.strokeStyle = '#4ea64e';
  ctx.lineWidth = camera.scale * 0.25;
  ctx.stroke();

  // Pebbles fixed to the ground show the motion on a flat stretch.
  ctx.fillStyle = '#7a5230';
  const right = toWorld(camera, width, 0).x_m;
  for (let x_m = Math.ceil(Math.max(camera.left_m, ground[0]!.x)); x_m <= right; x_m++) {
    const at = toScreen(camera, x_m, groundAt(ground, x_m) - (x_m % 2 === 0 ? 0.5 : 1.1));
    ctx.fillRect(at.x, at.y, camera.scale * 0.3, camera.scale * 0.18);
  }

  // The wall behind the start, and everything behind it.
  if (first.x > 0) {
    const top = first.y - wall_height_m * camera.scale;
    ctx.fillStyle = '#c4553d';
    ctx.fillRect(0, top, first.x, height - top);
    ctx.fillStyle = '#8f3a28';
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
  ctx.fillStyle = '#1d2733';
  ctx.fillRect(foot.x - 3, top, 6, foot.y - top);
  for (let x = 0; x < 5; x++) {
    for (let y = 0; y < 3; y++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#1d2733' : '#fff';
      ctx.fillRect(foot.x + x * cell, top + y * cell, cell, cell);
    }
  }
}

/** Each part rotated about its centre, in blueprint order as in the garage. */
function drawCar(ctx: CanvasRenderingContext2D, camera: Camera, view: RaceView): void {
  const cell = GRID.cell_m * camera.scale;
  for (const placed of [...view.parts].sort((a, b) => a.index - b.index)) {
    const part = findPart(placed.id)!;
    const { x, y } = toScreen(camera, placed.x_m, placed.y_m);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-placed.angle_rad);
    drawPart(ctx, part, (-part.w * cell) / 2, (-part.h * cell) / 2, cell);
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
    ['#f08a24', 1],
    ['#ffe14d', 0.55],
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
