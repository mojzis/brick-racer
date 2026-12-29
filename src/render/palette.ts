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
  bird: tones('#ffb3d1', '#e8508f', '#b32d68', '#5f1235'),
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
  gridStrong: '#7fa6ba',
  floor: { light: '#f0c48f', base: '#d9a066', joint: '#a8733f' },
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
  post: tones('#b98556', '#8f6138', '#6a4424', '#43290f'),
  wall: tones('#dc7a63', '#c4553d', '#9c3f2b', '#6b2718'),
  confetti: {
    pink: '#ff4f9a',
    lemon: '#ffe04a',
    aqua: '#19b5fe',
    lime: '#7ed321',
    violet: '#a45cff',
  },
  meadow: {
    sky: { top: '#86cdef', low: '#e6f6f6' },
    cloud: { light: '#ffffff', base: '#e4f1f7' },
    far: { light: '#d5eccd', base: '#c0e2c6' },
    near: { light: '#bfe3ab', base: '#a9d59f' },
    landmark: { light: '#fff3bd', base: '#ffdc66', shade: '#fbc94a' },
    turf: { light: '#7fcb6c', base: '#4ea64e', shade: '#37803a' },
    soil: '#a9713f',
    deep: '#7a4d28',
    pebble: { light: '#c8935f', base: '#875930' },
    dust: { light: '#fff6e0', shade: '#c9a06a' },
  },
  hills: {
    sky: { top: '#f4c48c', low: '#fdebcf' },
    cloud: { light: '#fff6e6', base: '#fbdfb9' },
    far: { light: '#e8dbee', base: '#d2c0de' },
    near: { light: '#cdbadc', base: '#b9a1cd' },
    landmark: { light: '#cfc3dc', base: '#b0a1c4', shade: '#a090b6' },
    turf: { light: '#e6c653', base: '#c9a227', shade: '#947413' },
    soil: '#8d6a55',
    deep: '#64483a',
    pebble: { light: '#b3917b', base: '#644a3b' },
    dust: { light: '#fff6e6', shade: '#cfa874' },
  },
  junkyard: {
    sky: { top: '#abb8c4', low: '#e6e4dc' },
    far: { light: '#cfccc5', base: '#bbb8b1' },
    near: { light: '#b6b0a7', base: '#a19b92' },
    landmark: { light: '#f0cd7c', base: '#dcae4c', shade: '#c0923a' },
    turf: { light: '#d3824b', base: '#b4602c', shade: '#84421a' },
    soil: '#55565c',
    deep: '#393a40',
    pebble: { light: '#c9ced8', base: '#8b919d' },
    dust: { light: '#fbf1e2', shade: '#b98f6a' },
  },
  canyon: {
    sky: { top: '#6fcac2', low: '#fdf0d8' },
    cloud: { light: '#fffaf0', base: '#e6f2e6' },
    far: { light: '#f6cfb4', base: '#ebb596' },
    near: { light: '#ecaa88', base: '#db9270' },
    haze: '#fdf0d8',
    landmark: { light: '#f9cfae', base: '#e3a07c', shade: '#cc8462' },
    turf: { light: '#f3a888', base: '#d4694c', shade: '#9e4230' },
    soil: '#a94a32',
    deep: '#6d2a1c',
    pebble: { light: '#d47a58', base: '#7f3322' },
    dust: { light: '#fff1e2', shade: '#cf8f6c' },
  },
  cliffs: {
    sky: { top: '#93b9dc', low: '#eef5f0' },
    cloud: { light: '#ffffff', base: '#e2ecf2' },
    far: { light: '#d6e2ea', base: '#bccdd9' },
    near: { light: '#b9cad6', base: '#9db2c1' },
    landmark: { light: '#f4fafc', base: '#a9bdca', shade: '#8ca3b4' },
    turf: { light: '#8fd08a', base: '#55a873', shade: '#357a54' },
    soil: '#71879b',
    deep: '#43566b',
    pebble: { light: '#a3b6c4', base: '#566b80' },
    dust: { light: '#f7fbfb', shade: '#9fb0bb' },
  },
  moon: {
    sky: { top: '#9691d6', low: '#ecdcec' },
    star: { light: '#ffffff', base: '#ffffff' },
    far: { light: '#dcd4e6', base: '#c5bcd6' },
    near: { light: '#c6bfd2', base: '#aea6c0' },
    landmark: { light: '#d2ecfb', base: '#7fb6ea', shade: '#6d9ad4' },
    turf: { light: '#f1eef2', base: '#cbc7d1', shade: '#98929f' },
    soil: '#86808f',
    deep: '#56505f',
    pebble: { light: '#aaa4b3', base: '#665f70' },
    dust: { light: '#ffffff', shade: '#787085' },
  },
  beach: {
    sky: { top: '#7fc4f2', low: '#fdf6dc' },
    cloud: { light: '#ffffff', base: '#e3f2fa' },
    far: { light: '#a5e3e0', base: '#80cfd3' },
    near: { light: '#f3e2b0', base: '#e3cb8e' },
    landmark: { light: '#ffffff', base: '#f08c8c', shade: '#b3a9b3' },
    turf: { light: '#fff0bd', base: '#efd187', shade: '#c9a157' },
    soil: '#c99a5b',
    deep: '#8f6636',
    pebble: { light: '#ffe9c4', base: '#a3743c' },
    dust: { light: '#fffaea', shade: '#cfae74' },
  },
  volcano: {
    sky: { top: '#e39a8f', low: '#ffe6c4' },
    far: { light: '#e0b4b0', base: '#cf9d9f' },
    near: { light: '#c79a9f', base: '#b4868e' },
    haze: '#ffb072',
    landmark: { light: '#ffd27a', base: '#c8979e', shade: '#b98891' },
    turf: { light: '#9a7f8c', base: '#6f5664', shade: '#4c3845' },
    soil: '#7d4a48',
    deep: '#472528',
    pebble: { light: '#ff9d5c', base: '#d4572f' },
    dust: { light: '#f6e6e0', shade: '#a58089' },
  },
  islands: {
    sky: { top: '#efa6c6', low: '#fff3e0' },
    cloud: { light: '#fff8f6', base: '#fbe1e6' },
    near: { light: '#ffffff', base: '#f6ecf4' },
    landmark: { light: '#fff0b0', base: '#8fc4ee', shade: '#76a5d6' },
    turf: { light: '#a4e07f', base: '#63b95e', shade: '#3f8a49' },
    soil: '#a37b5c',
    deep: '#6f4f3b',
    pebble: { light: '#c9a283', base: '#7a583f' },
    dust: { light: '#ffffff', shade: '#c3a6bd' },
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
