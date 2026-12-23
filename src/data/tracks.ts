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

export const HILLS: Track = {
  id: 'hills',
  points: [
    [-3, 0], [14, 0], [19, 0.5], [24, 1.3], [29, 2.2], [34, 2.8], [39, 3], [44, 2.7], [49, 2.4],
    [54, 2.4], [59, 3], [64, 4.1], [69, 5.2], [74, 5.9], [79, 6], [84, 5.5], [89, 4.9], [94, 4.8],
    [99, 5.5], [104, 6.7], [109, 7.9], [114, 8.6], [119, 8.5], [124, 7.9], [129, 7.3], [134, 7.2],
    [139, 7.9], [144, 9.1], [149, 10.3], [154, 11], [159, 10.9], [164, 10.3], [169, 9.7],
    [174, 9.6], [179, 10.3], [184, 11.5], [189, 12.7], [194, 13.4], [199, 13.3], [204, 12.7],
    [209, 12.1], [214, 12], [219, 12.7], [224, 13.9], [229, 15.1], [234, 15.8], [239, 15.7],
    [244, 15.1], [249, 14.5], [254, 14.4],
    // run-out past the finish
    [295, 14.4],
  ],
  wall_height_m: 8,
  length_m: 250,
  bumps: { seed: 1, height_m: 0.05, spacing_m: 1, from_m: 12, to_m: 245 },
};

export const JUNKYARD: Track = {
  id: 'junkyard',
  points: [
    [-3, 0], [14, 0], [18, 0.5], [24, 0.5], [28, 0], [40, 0], [50, 1], [54, 0.7], [66, 0.4],
    [68, 0], [72, 0], [74, 0.4], [84, 0.4], [85, 0.65], [86, 0.4], [89, 0.4], [90, 0.65],
    [91, 0.4], [94, 0.4], [95, 0.65], [96, 0.4], [110, 0.4], [122, 1.8], [134, 0.8], [146, 0.8],
    [148, 1.1], [152, 1.1], [154, 1.4], [158, 1.4], [160, 1.7], [166, 1.7], [172, 1], [184, 1],
    [194, 2], [198, 1.6], [208, 1.6], [210, 1.1], [215, 1.1], [218, 1.6], [230, 1.6], [242, 3],
    [254, 1.8], [264, 1.8], [265, 2.05], [266, 1.8], [269, 1.8], [270, 2.05], [271, 1.8],
    [274, 1.8], [275, 2.05], [276, 1.8], [288, 1.8], [298, 2.8], [302, 2.4], [314, 2.4], [316, 2],
    [320, 2], [322, 2.4], [332, 2.4], [341, 3.4], [350, 2.6],
    // run-out past the finish
    [395, 2.6],
  ],
  wall_height_m: 8,
  length_m: 350,
  bumps: { seed: 1, height_m: 0.08, spacing_m: 1, from_m: 12, to_m: 345 },
};

/** In the order they unlock: finishing one opens the next. */
export const TRACKS: readonly Track[] = [MEADOW, HILLS, JUNKYARD];
