/** Helpers for drawing a race between two of its views. */
import { GRID } from '../data/grid';
import { findPart } from '../sim/geometry';
import type { PartView, RaceView } from '../sim/race';
import type { Reach } from './camera';

export const seatOf = (view: RaceView): PartView => view.parts.find((p) => p.id === 'seat')!;

const between = (a: number, b: number, share: number) => a + (b - a) * share;

/** The parts and birds `share` of the way from `previous` to `current`. */
export function interpolate(previous: RaceView, current: RaceView, share: number): RaceView {
  const birds = current.birds?.map((bird, i) => {
    const from = previous.birds?.[i] ?? bird;
    return { ...bird, x_m: between(from.x_m, bird.x_m, share), y_m: between(from.y_m, bird.y_m, share) };
  });
  return {
    ...current,
    ...(birds && { birds }),
    parts: current.parts.map((part, i) => {
      const from = previous.parts[i]!;
      return {
        ...part,
        x_m: between(from.x_m, part.x_m, share),
        y_m: between(from.y_m, part.y_m, share),
        angle_rad: between(from.angle_rad, part.angle_rad, share),
      };
    }),
  };
}

/** How far the parts of a car that stands level, as at the start, reach from its seat's middle. */
export function reachOf(view: RaceView): Reach {
  const seat = seatOf(view);
  const reach: Reach = { behind_m: 0, ahead_m: 0, above_m: 0, below_m: 0 };
  for (const { id, x_m, y_m } of view.parts) {
    const part = findPart(id)!;
    const wheel = part.kind === 'wheel';
    const halfWidth = wheel ? part.radius_m : (part.w * GRID.cell_m) / 2;
    const halfHeight = wheel ? part.radius_m : (part.h * GRID.cell_m) / 2;
    reach.behind_m = Math.max(reach.behind_m, seat.x_m - x_m + halfWidth);
    reach.ahead_m = Math.max(reach.ahead_m, x_m - seat.x_m + halfWidth);
    reach.above_m = Math.max(reach.above_m, y_m - seat.y_m + halfHeight);
    reach.below_m = Math.max(reach.below_m, seat.y_m - y_m + halfHeight);
  }
  return reach;
}
