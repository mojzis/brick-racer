/** Reading the ground line of a track for the drawing; its points run from left to right. */
import { firstFrom, type Point } from '../sim/terrain';

export { firstFrom, groundAt, overGap } from '../sim/terrain';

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
