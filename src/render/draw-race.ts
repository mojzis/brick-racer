/** Draws the race: backdrop, track, cars and particles. */
import { GRID } from '../data/grid';
import { findPart } from '../sim/geometry';
import type { PartView, RaceView } from '../sim/race';
import { followed, toScreen, type Camera } from './camera';
import { drawBackdrop } from './draw-backdrop';
import { drawFinish, drawGround, drawMarks, type Course } from './draw-ground';
import { drawPart } from './draw-part';
import { drawParticles, type Particle } from './effects';
import { drawFaded } from './faded';
import type { Rect } from './grid-geometry';
import { PALETTE } from './palette';

export interface DrawnCar {
  view: RaceView;
  /** `drawOrder` of its blueprint. */
  order: readonly number[];
}

/** How solid a computer car is drawn: the player's own stands out. */
const RIVAL_ALPHA = 0.4;
/** No part or flame is drawn farther than this from the part's middle, in cells. */
const REACH = 2;

export function drawRace(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: Camera,
  course: Course,
  car: DrawnCar,
  rivals: readonly DrawnCar[] = [],
  particles: readonly Particle[] = [],
): void {
  // Everything is painted over anyway, but this lets the browser drop older frames that it has
  // not painted yet; without it a slow device paints them all.
  ctx.clearRect(0, 0, width, height);
  const progress = (followed(camera, width) - course.start_x_m) / course.length_m || 0;
  drawBackdrop(ctx, width, height, camera, course.look, progress);
  drawMarks(ctx, width, camera, course);
  drawGround(ctx, width, height, camera, course);
  drawFinish(ctx, camera, course);
  if (rivals.length > 0) {
    drawFaded(ctx, RIVAL_ALPHA, boundsOf(camera, rivals), (layer) => {
      for (const rival of rivals) drawCar(layer, camera, rival);
    });
  }
  drawParticles(ctx, camera, particles, 'behind');
  drawCar(ctx, camera, car);
  drawParticles(ctx, camera, particles, 'front');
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
