/** Reference layouts, written out as literals: the expected values are traced by hand. */
import type { Blueprint } from '../src/sim/geometry';

/** The starter car. */
export const REF: Blueprint = {
  parts: [
    { id: 'brick-2x1', x: 2, y: 1 },
    { id: 'brick-2x1', x: 4, y: 1 },
    { id: 'brick-2x1', x: 6, y: 1 },
    { id: 'wheel-small', x: 2, y: 0 },
    { id: 'wheel-small', x: 7, y: 0 },
    { id: 'motor-small', x: 3, y: 2 },
    { id: 'battery-small', x: 7, y: 2 },
    { id: 'seat', x: 5, y: 2 },
  ],
};

/** REF with tier-1 motor and tier-1 wheels. */
export const UPGRADED: Blueprint = {
  parts: [
    { id: 'brick-2x1', x: 2, y: 1 },
    { id: 'brick-2x1', x: 4, y: 1 },
    { id: 'brick-2x1', x: 6, y: 1 },
    { id: 'wheel-t1', x: 2, y: 0 },
    { id: 'wheel-t1', x: 7, y: 0 },
    { id: 'motor-t1', x: 3, y: 2 },
    { id: 'battery-small', x: 7, y: 2 },
    { id: 'seat', x: 5, y: 2 },
  ],
};

const SIX: Blueprint['parts'] = [
  { id: 'brick-2x1', x: 1, y: 1 },
  { id: 'brick-2x1', x: 3, y: 1 },
  { id: 'brick-2x1', x: 5, y: 1 },
  { id: 'brick-2x1', x: 7, y: 1 },
  { id: 'wheel-t2', x: 1, y: 0 },
  { id: 'wheel-t2', x: 5, y: 0 },
  { id: 'wheel-t2', x: 8, y: 0 },
];

/** The reference build of the cliffs: grip on three wheels and a strong motor. */
export const CLIFFS_REF: Blueprint = {
  parts: [
    ...SIX,
    { id: 'motor-t2', x: 3, y: 2 },
    { id: 'battery-t2', x: 6, y: 2 },
    { id: 'seat', x: 5, y: 2 },
  ],
};

/** The reference build of the moon: a big battery, and a wing that keeps it level. */
export const MOON_REF: Blueprint = {
  parts: [
    ...SIX,
    { id: 'motor-t1', x: 3, y: 2 },
    { id: 'battery-t3', x: 6, y: 2 },
    { id: 'seat', x: 5, y: 2 },
    { id: 'wing-t2', x: 4, y: 2 },
  ],
};

/** Top-heavy: the motor sits four cells above the wheels. */
export const TALL: Blueprint = {
  parts: [
    { id: 'brick-2x1', x: 2, y: 1 },
    { id: 'brick-2x1', x: 4, y: 1 },
    { id: 'brick-2x1', x: 4, y: 2 },
    { id: 'brick-2x1', x: 4, y: 3 },
    { id: 'wheel-small', x: 2, y: 0 },
    { id: 'wheel-small', x: 5, y: 0 },
    { id: 'motor-small', x: 4, y: 4 },
    { id: 'battery-small', x: 3, y: 2 },
    { id: 'seat', x: 2, y: 2 },
  ],
};

/** Same parts and wheelbase as TALL, with the motor at the bottom of the stack. */
export const LOW: Blueprint = {
  parts: [
    { id: 'brick-2x1', x: 2, y: 1 },
    { id: 'brick-2x1', x: 4, y: 1 },
    { id: 'brick-2x1', x: 4, y: 3 },
    { id: 'brick-2x1', x: 4, y: 4 },
    { id: 'wheel-small', x: 2, y: 0 },
    { id: 'wheel-small', x: 5, y: 0 },
    { id: 'motor-small', x: 4, y: 2 },
    { id: 'battery-small', x: 3, y: 2 },
    { id: 'seat', x: 2, y: 2 },
  ],
};

/** The seat hangs low at the back, so its head is level with the start wall. */
export const LOW_SEAT: Blueprint = {
  parts: [
    { id: 'seat', x: 1, y: 1 },
    { id: 'brick-2x1', x: 2, y: 1 },
    { id: 'brick-2x1', x: 4, y: 1 },
    { id: 'brick-2x1', x: 6, y: 1 },
    { id: 'wheel-small', x: 2, y: 0 },
    { id: 'wheel-small', x: 7, y: 0 },
    { id: 'motor-small', x: 3, y: 2 },
    { id: 'battery-small', x: 7, y: 2 },
  ],
};

/** Cars that rocked forever on an empty battery; found by a sweep of random legal cars. */
export const ROCKERS: readonly Blueprint[] = [
  {
    parts: [
      { id: 'seat', x: 4, y: 2 },
      { id: 'brick-2x1', x: 5, y: 2 },
      { id: 'motor-small', x: 6, y: 1 },
      { id: 'battery-small', x: 3, y: 3 },
      { id: 'brick-2x1', x: 4, y: 4 },
      { id: 'brick-2x1', x: 5, y: 0 },
      { id: 'brick-2x1', x: 7, y: 1 },
      { id: 'wheel-small', x: 4, y: 1 },
    ],
  },
  {
    parts: [
      { id: 'seat', x: 0, y: 5 },
      { id: 'motor-small', x: 1, y: 5 },
      { id: 'battery-small', x: 1, y: 6 },
      { id: 'wheel-small', x: 0, y: 7 },
      { id: 'brick-2x1', x: 1, y: 7 },
      { id: 'brick-2x1', x: 0, y: 4 },
      { id: 'brick-2x1', x: 0, y: 3 },
    ],
  },
  {
    parts: [
      { id: 'seat', x: 4, y: 6 },
      { id: 'motor-t1', x: 3, y: 7 },
      { id: 'battery-small', x: 3, y: 6 },
      { id: 'wheel-t1', x: 3, y: 5 },
      { id: 'battery-small', x: 2, y: 6 },
      { id: 'brick-2x1', x: 5, y: 7 },
      { id: 'motor-t1', x: 2, y: 5 },
      { id: 'brick-2x1', x: 2, y: 4 },
    ],
  },
];
