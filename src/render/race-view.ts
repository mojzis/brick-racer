/** Helpers for drawing a race between two of its views. */
import type { PartView, RaceView } from '../sim/race';

export const seatOf = (view: RaceView): PartView => view.parts.find((p) => p.id === 'seat')!;

const between = (a: number, b: number, share: number) => a + (b - a) * share;

/** The parts `share` of the way from `previous` to `current`. */
export function interpolate(previous: RaceView, current: RaceView, share: number): RaceView {
  return {
    ...current,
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
