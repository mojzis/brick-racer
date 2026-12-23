/**
 * Every colour of the game. `src/style.css` mirrors the ones it needs as `--group-tone`
 * variables, as CSS can't import this; `tests/palette.test.ts` holds the two together.
 */
import type { PartId, PartKind } from '../data/parts';

/** One colour lit from the top left; `line` is its outline. */
export type Tones = {
  light: string;
  base: string;
  shade: string;
  line: string;
};

const tones = (light: string, base: string, shade: string, line: string): Tones => ({
  light,
  base,
  shade,
  line,
});

export const PALETTE = {
  ink: '#1d2733',
  paper: '#ffffff',

  // Parts and icons.
  brick: tones('#f58a74', '#e8553d', '#b93a26', '#7c2114'),
  seat: tones('#7aa9f5', '#3d7de8', '#24508f', '#16345f'),
  motor: tones('#b48be3', '#8a55c9', '#653a9b', '#3f2265'),
  motor1: tones('#9766d6', '#6b36ad', '#4c2480', '#2e1352'),
  motor2: tones('#7b4cbb', '#53288c', '#3a1a66', '#210c3f'),
  motor3: tones('#6140a0', '#3b1a68', '#28104a', '#14052b'),
  battery: tones('#6fc77c', '#3f9e4d', '#2c7438', '#184822'),
  wing: tones('#fbb367', '#f08a24', '#c0650f', '#7d3d04'),
  spring: tones('#bcc5d3', '#8b96a8', '#646f82', '#3c4554'),
  metal: tones('#dfe4ec', '#c9ced8', '#98a0ae', '#555b66'),
  rubber: tones('#54545f', '#2b2b33', '#1c1c22', '#0e0e12'),
  gold: tones('#ffe88f', '#ffd23f', '#d9a514', '#7d5a00'),
  go: tones('#2f9a52', '#0b6b2b', '#085221', '#053a17'),
  stop: tones('#dd3b50', '#b3001b', '#8c0014', '#5c000d'),
  bronze: '#d9925b',
  skin: '#f2c196',
  skinLine: '#8a5532',
  shirt: '#f5b82e',
  bolt: '#ffe14d',
  flame: '#f08a24',

  // The garage.
  sky: '#9fd8f0',
  grid: '#e8f4fa',
  gridLine: '#9bbccd',
  veil: '#ffffff73',

  // Button faces: at rest, pressed and the darker edge at the right and bottom.
  face: '#ffffff',
  faceDown: '#cbd5de',
  faceEdge: '#d3dce4',
  off: '#d5dbe1',
  offDown: '#b0bac4',
  offEdge: '#b7c0c9',
  on: '#b9e3c6',
  onDown: '#8fc7a1',
  onEdge: '#92c9a4',
  glass: '#ffffffbf',
  fuel: '#f08a248c',

  // The race.
  post: '#7a5230',
  wall: '#c4553d',
  wallLine: '#8f3a28',
  meadow: {
    sky: '#9fd8f0',
    far: '#b9e3c6',
    soil: '#a9713f',
    turf: '#4ea64e',
    pebble: '#7a5230',
  },
  hills: {
    sky: '#f6d6a8',
    far: '#b49ac9',
    soil: '#8d6a55',
    turf: '#c9a227',
    pebble: '#5f4638',
  },
  junkyard: {
    sky: '#c3c9cf',
    far: '#98928a',
    soil: '#55565c',
    turf: '#b4602c',
    pebble: '#c9ced8',
  },
} as const;

const KIND: Record<PartKind, Tones> = {
  brick: PALETTE.brick,
  seat: PALETTE.seat,
  wheel: PALETTE.rubber,
  motor: PALETTE.motor,
  battery: PALETTE.battery,
  spring: PALETTE.spring,
  wing: PALETTE.wing,
  bumper: PALETTE.rubber,
  rocket: PALETTE.metal,
};

/** Stronger motors are darker. */
const OWN: Partial<Record<PartId, Tones>> = {
  'motor-t1': PALETTE.motor1,
  'motor-t2': PALETTE.motor2,
  'motor-t3': PALETTE.motor3,
};

export const tonesOf = (part: { id: PartId; kind: PartKind }): Tones =>
  OWN[part.id] ?? KIND[part.kind];
