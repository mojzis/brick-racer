/** Reading the ground line of a track; its points run from left to right. */
import type { Point } from '../sim/terrain';

/** Index of the first point at or right of `x_m`; the length if there is none. */
export function firstFrom(ground: readonly Point[], x_m: number): number {
  let [low, high] = [0, ground.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (ground[middle]!.x < x_m) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** Height of the ground under `x_m`; level beyond both ends, and straight from rim to rim over a gap. */
export function groundAt(ground: readonly Point[], x_m: number): number {
  const next = firstFrom(ground, x_m);
  if (next === 0) return ground[0]!.y;
  if (next === ground.length) return ground.at(-1)!.y;
  const a = ground[next - 1]!;
  const b = ground[next]!;
  return a.y + ((b.y - a.y) * (x_m - a.x)) / (b.x - a.x);
}

/** Between the rims of a gap; both rims themselves are ground. */
export function overGap(ground: readonly Point[], x_m: number): boolean {
  const next = firstFrom(ground, x_m);
  return ground[next - 1]?.gap === true && next < ground.length && x_m < ground[next]!.x;
}

export interface Nearest {
  distance_m: number;
  /** Direction of the ground there, to the right; length 1. */
  along: Point;
}

/** The ground nearest to a point, looking at most `reach_m` to each side. */
export function nearestGround(
  ground: readonly Point[],
  x_m: number,
  y_m: number,
  reach_m: number,
): Nearest {
  let nearest: Nearest = { distance_m: Infinity, along: { x: 1, y: 0 } };
  const from = Math.max(1, firstFrom(ground, x_m - reach_m));
  for (let i = from; i < ground.length && ground[i - 1]!.x <= x_m + reach_m; i++) {
    const a = ground[i - 1]!;
    const b = ground[i]!;
    if (a.gap) continue;
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const length = Math.hypot(dx, dy);
    const share = ((x_m - a.x) * dx + (y_m - a.y) * dy) / length ** 2;
    const at = Math.min(Math.max(share, 0), 1);
    const distance_m = Math.hypot(x_m - a.x - at * dx, y_m - a.y - at * dy);
    if (distance_m < nearest.distance_m) {
      nearest = { distance_m, along: { x: dx / length, y: dy / length } };
    }
  }
  return nearest;
}

/** More than any camera sees past the finish. */
const BEYOND_M = 100;

/** The sim's ground, drawn on level past its end: the wide view of a big car reaches farther. */
export function groundToDraw(ground: readonly Point[]): Point[] {
  const last = ground.at(-1)!;
  return [...ground, { x: last.x + BEYOND_M, y: last.y }];
}
