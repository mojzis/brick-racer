import { BEACH, ISLANDS, VOLCANO } from './bird-tracks';
import { PHYSICS } from './physics';

/** Points that move together: by one random amount up or down, and one left or right. */
export interface TrackFeature {
  /** The x of each point as declared in `points`. */
  at: readonly number[];
  /** At most this far up or down; absent = not at all. */
  up_m?: number;
  /** At most this far left or right; absent = not at all. */
  along_m?: number;
}

/**
 * A bird that flies to and fro over one spot, low in the middle and high at both ends. When it
 * comes by differs from ride to ride.
 */
export interface Bird {
  /** The middle of its path. */
  x_m: number;
  /** How far it flies to either side. */
  range_m: number;
  /** Its height over the ground, at least and at most. */
  low_m: number;
  high_m: number;
  /** There and back again: it comes down twice in this time. */
  period_s: number;
}

export interface Track {
  id: string;
  /**
   * Hand-made ground as [x, y] in metres, x strictly increasing. A wall stands on the
   * first point; the car spawns at x = 0, so the first point is behind it.
   */
  points: readonly (readonly [x: number, y: number])[];
  /** The x in `points` of each left rim: no ground from there to the next point. Absent = none. */
  gaps?: readonly number[];
  /** Absent = `PHYSICS.gravity_m_s2`. */
  gravity_m_s2?: number;
  wall_height_m: number;
  /** How far the seat has to travel from where it spawned. */
  length_m: number;
  /** Small random height on top of the points, between from_m and to_m. */
  bumps: { seed: number; height_m: number; spacing_m: number; from_m: number; to_m: number };
  /** What differs from ride to ride, in rising x; all other points stay. */
  features: readonly TrackFeature[];
  /** In rising x; absent = none. */
  birds?: readonly Bird[];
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
  // The first bump stays, C3 is tuned on it, and so does the ditch: moved by 0.15 m it already
  // stopped the tier-1 car on 1 ride of 40.
  features: [
    { at: [36], up_m: 0.3 },
    { at: [63], up_m: 0.3 },
    { at: [79, 84], up_m: 0.06 },
    { at: [98], up_m: 0.1 },
    { at: [138], up_m: 0.3 },
    { at: [160], up_m: 0.3 },
    { at: [182], up_m: 0.3 },
  ],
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
  features: [
    { at: [34, 39, 44], up_m: 0.3 },
    { at: [49, 54], up_m: 0.3 },
    { at: [74, 79], up_m: 0.3 },
    { at: [89, 94], up_m: 0.3 },
    { at: [114, 119], up_m: 0.3 },
    { at: [129, 134], up_m: 0.3 },
    { at: [154, 159], up_m: 0.3 },
    { at: [169, 174], up_m: 0.3 },
    { at: [194, 199], up_m: 0.3 },
    { at: [209, 214], up_m: 0.3 },
    { at: [234, 239], up_m: 0.3 },
  ],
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
  features: [
    { at: [50], up_m: 0.3, along_m: 2 },
    { at: [68, 72], up_m: 0.15 },
    { at: [85, 90, 95], up_m: 0.08 },
    { at: [122], up_m: 0.35, along_m: 3 },
    { at: [148, 152], up_m: 0.1 },
    { at: [154, 158], up_m: 0.1 },
    { at: [160, 166], up_m: 0.1 },
    { at: [194], up_m: 0.3, along_m: 2 },
    { at: [210, 215], up_m: 0.15 },
    { at: [242], up_m: 0.35, along_m: 3 },
    { at: [265, 270, 275], up_m: 0.08 },
    { at: [298], up_m: 0.3, along_m: 2 },
    { at: [316, 320], up_m: 0.15 },
    { at: [341], up_m: 0.3, along_m: 2 },
  ],
};

export const CANYON: Track = {
  id: 'canyon',
  // The points 1.4 m apart before 235 and 316 keep bumps off the last metres of the hardest ramps.
  points: [
    [-3, 0], [14, 0],
    [30, 0], [36, 0.9], [38.4, 0.7],
    [62, 0], [82, 0], [89, 1.3], [92, 1.1],
    [112, 0.2], [122, 1.2], [134, 0.2], [150, 0.2], [158, 1.8], [162, 1.6],
    [182, 0.4], [196, 0.4], [198, 0.7], [204, 0.7], [206, 0.4], [226, 0.4],
    [232.2, 1.36], [233.6, 1.58], [235, 1.8], [240.4, 1.8],
    [262, 0.6], [272, 1.6], [284, 0.6], [306, 0.6],
    [313.2, 1.75], [314.6, 1.98], [316, 2.2], [321.5, 2.1],
    [346, 0.8], [368, 0.8], [376, 1.9], [380.4, 1.8],
    // run-out past the finish
    [400, 1.2], [450, 1.2],
  ],
  gaps: [36, 89, 158, 235, 316, 376],
  wall_height_m: 8,
  length_m: 400,
  bumps: { seed: 1, height_m: 0.05, spacing_m: 1, from_m: 12, to_m: 395 },
  // A gap differs by the height of its rims and by where the far one stands; no left rim moves sideways.
  features: [
    { at: [36], up_m: 0.15 },
    { at: [38.4], along_m: 0.3 },
    { at: [62, 82], up_m: 0.15 },
    { at: [89], up_m: 0.15 },
    { at: [92], along_m: 0.3 },
    { at: [122], up_m: 0.35, along_m: 2 },
    { at: [158], up_m: 0.15 },
    { at: [162], along_m: 0.3 },
    { at: [232.2, 233.6, 235], up_m: 0.08 },
    { at: [240.4], along_m: 0.2 },
    { at: [272], up_m: 0.35, along_m: 2 },
    { at: [313.2, 314.6, 316], up_m: 0.05 },
    { at: [321.5], along_m: 0.2 },
    { at: [346, 368], up_m: 0.15 },
    { at: [376], up_m: 0.08 },
    { at: [380.4], along_m: 0.3 },
  ],
};

export const CLIFFS: Track = {
  id: 'cliffs',
  points: [
    [-3, 0], [14, 0],
    [26, 0], [29, 0.6], [32, 2.1], [35.4, 4.6], [39.4, 6], [51.4, 6], [53.4, 5.5], [54.3, 4.8], [57.3, 4],
    [95.3, 3.5], [98.3, 4.1], [101.3, 5.6], [110.2, 12.1], [114.2, 13.5], [126.2, 13.5], [128.2, 13], [129.7, 11.8], [132.7, 11],
    [172.7, 10.5], [175.7, 11.6], [213.4, 39.1], [217.4, 40.5], [229.4, 40.5], [231.4, 40], [233.6, 38.3], [236.6, 37.5],
    [292.6, 36], [295.6, 36.6], [298.6, 38.1], [303.4, 41.6], [307.4, 43], [319.4, 43], [321.4, 42.5], [322.9, 41.3], [325.9, 40.5],
    [369.9, 40], [372.9, 40.6], [375.9, 42.1], [380.7, 45.6], [384.7, 47], [396.7, 47],
    // run-out past the finish
    [470, 47],
  ],
  wall_height_m: 8, length_m: 420,
  bumps: { seed: 1, height_m: 0.05, spacing_m: 1, from_m: 12, to_m: 415 },
  features: [
    { at: [39.4, 51.4], up_m: 0.3 }, { at: [114.2, 126.2], up_m: 0.3 }, { at: [217.4, 229.4], up_m: 0.3 },
    { at: [307.4, 319.4], up_m: 0.3 }, { at: [384.7, 396.7], up_m: 0.3 },
  ],
};

export const MOON: Track = {
  id: 'moon',
  gravity_m_s2: 3.3,
  points: [
    [-3, 0], [14, 0], [28, 0],
    [34, 1.4], [41, -2.1], [48, -4], [60, -4], [67, -2.1], [74, 1.4], [80, 0], [102, 0],
    [108, 1.4], [115, -2.1], [122, -4], [134, -4], [141, -2.1], [148, 1.4], [154, 0], [176, 0],
    [182, 1.4], [189, -2.1], [196, -4], [208, -4], [215, -2.1], [222, 1.4], [228, 0], [250, 0],
    [256, 1.4], [263, -2.1], [270, -4], [282, -4], [289, -2.1], [296, 1.4], [302, 0], [324, 0],
    [330, 1.4], [337, -2.1], [344, -4], [356, -4], [363, -2.1], [370, 1.4], [376, 0], [398, 0],
    [404, 1.4], [411, -2.1], [418, -4], [430, -4], [437, -2.1], [444, 1.4], [450, 0], [472, 0],
    // run-out past the finish
    [550, 0],
  ],
  wall_height_m: 8, length_m: 500,
  bumps: { seed: 1, height_m: 0.05, spacing_m: 1, from_m: 12, to_m: 495 },
  // Six craters: each rim by 0.2 m, each floor by 0.3 m and 1 m sideways.
  features: [
    { at: [34], up_m: 0.2 }, { at: [48, 60], up_m: 0.3, along_m: 1 }, { at: [74], up_m: 0.2 },
    { at: [108], up_m: 0.2 }, { at: [122, 134], up_m: 0.3, along_m: 1 }, { at: [148], up_m: 0.2 },
    { at: [182], up_m: 0.2 }, { at: [196, 208], up_m: 0.3, along_m: 1 }, { at: [222], up_m: 0.2 },
    { at: [256], up_m: 0.2 }, { at: [270, 282], up_m: 0.3, along_m: 1 }, { at: [296], up_m: 0.2 },
    { at: [330], up_m: 0.2 }, { at: [344, 356], up_m: 0.3, along_m: 1 }, { at: [370], up_m: 0.2 },
    { at: [404], up_m: 0.2 }, { at: [418, 430], up_m: 0.3, along_m: 1 }, { at: [444], up_m: 0.2 },
  ],
};

export const gravityOf = (track: Track): number => track.gravity_m_s2 ?? PHYSICS.gravity_m_s2;

/** In the order they unlock: finishing one opens the next. */
export const TRACKS: readonly Track[] = [MEADOW, HILLS, JUNKYARD, CANYON, CLIFFS, MOON, BEACH, VOLCANO, ISLANDS];
