/** The last three tracks: the ones with birds. */
import type { Track } from './tracks';

export const BEACH: Track = {
  id: 'beach',
  points: [
    [-3, 0], [14, 0], [30, 0],
    // dunes: a long way up, a short one down
    [42, 1.6], [46, 0.3], [58, 0.3], [70, 2], [74, 0.5], [92, 0.5],
    // ripples
    [94, 0.8], [96, 0.5], [99, 0.5], [101, 0.8], [103, 0.5], [106, 0.5], [108, 0.8], [110, 0.5], [130, 0.5],
    // the big dune
    [146, 4.2], [152, 4.6], [158, 4.2], [168, 1], [190, 0.4],
    // pools with a floor
    [193, -0.3], [201, -0.3], [204, 0.4], [216, 0.4], [219, -0.3], [227, -0.3], [230, 0.4], [250, 0.4],
    [262, 2.2], [266, 0.6], [280, 0.6], [292, 2.4], [296, 0.8], [318, 0.8],
    // ripples
    [320, 1.1], [322, 0.8], [325, 0.8], [327, 1.1], [329, 0.8], [350, 0.8],
    // the second big dune
    [368, 5], [374, 5.4], [380, 5], [392, 1.2], [412, 0.8], [424, 2.2], [430, 0.8], [445, 0.8],
    // run-out past the finish
    [500, 0.8],
  ],
  wall_height_m: 8,
  length_m: 450,
  bumps: { seed: 1, height_m: 0.05, spacing_m: 1, from_m: 12, to_m: 440 },
  features: [
    { at: [42], up_m: 0.25, along_m: 1 }, { at: [70], up_m: 0.25, along_m: 1 }, { at: [94, 101, 108], up_m: 0.06 },
    { at: [146, 152, 158], up_m: 0.3 }, { at: [193, 201], up_m: 0.1 }, { at: [219, 227], up_m: 0.1 },
    { at: [262], up_m: 0.25, along_m: 1 }, { at: [292], up_m: 0.25, along_m: 1 }, { at: [320, 327], up_m: 0.06 },
    { at: [368, 374, 380], up_m: 0.3 }, { at: [424], up_m: 0.25, along_m: 1 },
  ],
  birds: [
    { x_m: 82, range_m: 7, low_m: 1.9, high_m: 5, period_s: 7 },
    { x_m: 120, range_m: 6, low_m: 1.9, high_m: 4.5, period_s: 6 },
    { x_m: 180, range_m: 7, low_m: 1.9, high_m: 5, period_s: 7 },
    { x_m: 240, range_m: 6, low_m: 1.9, high_m: 4.5, period_s: 6 },
    { x_m: 308, range_m: 7, low_m: 1.9, high_m: 5, period_s: 6 },
    { x_m: 340, range_m: 6, low_m: 1.9, high_m: 4.5, period_s: 7 },
    { x_m: 403, range_m: 7, low_m: 1.9, high_m: 5, period_s: 6 },
  ],
};

export const VOLCANO: Track = {
  id: 'volcano',
  points: [
    [-3, 0], [14, 0], [30, 0],
    [37, 1.2], [40.4, 1], [62, 1], [74, 5], [80, 5.6], [98, 5.6],
    [105, 6.9], [109, 6.6], [130, 6], [152, 6],
    // up the mountain
    [155, 7.1], [189, 31.9], [193, 33.2], [212, 33.2], [219, 34.4], [223.4, 34.1], [244, 33.6], [262, 33.6],
    // over the crater
    [269, 34.9], [273.6, 34.6], [300, 33.8],
    // down the other side
    [324, 26.6], [346, 25.8], [353, 27], [357.4, 26.6], [382, 25.6], [402, 21.4], [428, 20.6], [435, 21.8], [439, 21.5],
    [460, 20.2],
    // run-out past the finish
    [476, 19.2], [540, 19.2],
  ],
  gaps: [37, 105, 219, 269, 353, 435],
  wall_height_m: 8,
  length_m: 480,
  bumps: { seed: 1, height_m: 0.05, spacing_m: 1, from_m: 12, to_m: 475 },
  features: [
    { at: [37], up_m: 0.12 }, { at: [40.4], along_m: 0.3 }, { at: [74, 80], up_m: 0.3 }, { at: [105], up_m: 0.12 },
    { at: [109], along_m: 0.3 }, { at: [193, 212], up_m: 0.2 }, { at: [219], up_m: 0.12 }, { at: [223.4], along_m: 0.3 },
    { at: [244, 262], up_m: 0.2 }, { at: [269], up_m: 0.1 }, { at: [273.6], along_m: 0.3 }, { at: [300], up_m: 0.2 },
    { at: [353], up_m: 0.12 }, { at: [357.4], along_m: 0.3 }, { at: [382], up_m: 0.2 }, { at: [435], up_m: 0.12 },
    { at: [439], along_m: 0.3 },
  ],
  birds: [
    { x_m: 52, range_m: 5, low_m: 2, high_m: 5, period_s: 6 },
    { x_m: 89, range_m: 6, low_m: 2, high_m: 5, period_s: 6 },
    { x_m: 141, range_m: 6, low_m: 1.9, high_m: 4.5, period_s: 5 },
    { x_m: 203, range_m: 5, low_m: 2, high_m: 5, period_s: 6 },
    { x_m: 253, range_m: 5, low_m: 1.9, high_m: 4.5, period_s: 5 },
    { x_m: 290, range_m: 6, low_m: 2, high_m: 5, period_s: 6 },
    { x_m: 338, range_m: 5, low_m: 2, high_m: 5, period_s: 5 },
    { x_m: 370, range_m: 6, low_m: 2, high_m: 5, period_s: 6 },
    { x_m: 417, range_m: 6, low_m: 1.9, high_m: 4.5, period_s: 5 },
  ],
};

export const ISLANDS: Track = {
  id: 'islands',
  gravity_m_s2: 6,
  points: [
    [-3, 0], [14, 0], [32, 0],
    [40, 1.3], [45, 1], [66, 0.4], [78, 0.4], [86, 1.8], [91.4, 1.5],
    [112, 2.6], [124, 1.6], [138, 1.6], [146, 3], [151.6, 2.6],
    [172, 0.6], [190, 0.6], [198, 2], [203.4, 2],
    [224, 4.2], [236, 3], [252, 3], [260, 4.4], [265.6, 4],
    [288, 1.6], [306, 1.6], [314, 3], [319.6, 2.6],
    [340, 3.8], [352, 2.6], [368, 2.6], [376, 4], [381.6, 3.6],
    [404, 1.2], [424, 1.2], [432, 2.6], [437.6, 2.2],
    [458, 3.2], [470, 2], [488, 2], [496, 3.3], [501.4, 3],
    // run-out past the finish
    [520, 2.4], [580, 2.4],
  ],
  gaps: [40, 86, 146, 198, 260, 314, 376, 432, 496],
  wall_height_m: 8,
  length_m: 520,
  bumps: { seed: 1, height_m: 0.05, spacing_m: 1, from_m: 12, to_m: 515 },
  features: [
    { at: [40], up_m: 0.12 }, { at: [45], along_m: 0.3 }, { at: [86], up_m: 0.12 }, { at: [91.4], along_m: 0.2 },
    { at: [112], up_m: 0.3, along_m: 1 }, { at: [146], up_m: 0.12 }, { at: [151.6], along_m: 0.2 },
    { at: [172, 190], up_m: 0.15 }, { at: [198], up_m: 0.12 }, { at: [203.4], along_m: 0.2 },
    { at: [224], up_m: 0.3, along_m: 1 }, { at: [260], up_m: 0.12 }, { at: [265.6], along_m: 0.2 },
    { at: [288, 306], up_m: 0.15 }, { at: [314], up_m: 0.12 }, { at: [319.6], along_m: 0.2 },
    { at: [340], up_m: 0.3, along_m: 1 }, { at: [376], up_m: 0.12 }, { at: [381.6], along_m: 0.2 },
    { at: [404, 424], up_m: 0.15 }, { at: [432], up_m: 0.12 }, { at: [437.6], along_m: 0.2 },
    { at: [458], up_m: 0.3, along_m: 1 }, { at: [496], up_m: 0.12 }, { at: [501.4], along_m: 0.2 },
  ],
  birds: [
    { x_m: 60, range_m: 6, low_m: 2, high_m: 6, period_s: 6 },
    { x_m: 118, range_m: 7, low_m: 2, high_m: 6, period_s: 5 },
    { x_m: 181, range_m: 6, low_m: 1.9, high_m: 5, period_s: 6 },
    { x_m: 230, range_m: 7, low_m: 2, high_m: 6, period_s: 5 },
    { x_m: 297, range_m: 6, low_m: 1.9, high_m: 5, period_s: 6 },
    { x_m: 345, range_m: 7, low_m: 2, high_m: 6, period_s: 5 },
    { x_m: 414, range_m: 6, low_m: 1.9, high_m: 5, period_s: 6 },
    { x_m: 463, range_m: 7, low_m: 2, high_m: 6, period_s: 5 },
  ],
};
