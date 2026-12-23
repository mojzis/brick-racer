export interface Track {
  id: string;
  /**
   * Hand-made ground as [x, y] in metres, x strictly increasing. A wall stands on the
   * first point; the car spawns at x = 0, so the first point is behind it.
   */
  points: readonly (readonly [x: number, y: number])[];
  wall_height_m: number;
  /** How far the seat has to travel from where it spawned. */
  length_m: number;
  /** Small random height on top of the points, between from_m and to_m. */
  bumps: { seed: number; height_m: number; spacing_m: number; from_m: number; to_m: number };
}

export const MEADOW: Track = {
  id: 'meadow',
  points: [
    // flat start
    [-3, 0], [14, 0],
    // first bump: tips a top-heavy car
    [16, 0.86], [18, 0],
    // hills
    [28, 0], [36, 1.2], [45, 0.1], [55, 0], [63, 0.9], [72, 0.1],
    // washboard
    [78, 0.1], [79, 0.35], [80, 0.1], [83, 0.1], [84, 0.35], [85, 0.1],
    // ramp
    [92, 0.1], [98, 1.3], [99, 0.2],
    // ditch with a floor
    [112, 0.1], [113, -0.7], [116, -0.7], [118, 0],
    // long rollers
    [128, 0], [138, 1.4], [150, 0], [160, 0.9], [170, 0], [182, 1], [194, 0],
    // run-out past the finish
    [230, 0],
  ],
  wall_height_m: 8,
  length_m: 200,
  bumps: { seed: 1, height_m: 0.05, spacing_m: 1, from_m: 12, to_m: 195 },
};
