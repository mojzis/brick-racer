/** Starter-part cars that lose parts on track 1 with the gas held; literals, placeable in order. */
import type { PartId } from '../src/data/parts';
import type { Blueprint } from '../src/sim/geometry';

const car = (...parts: [PartId, number, number][]): Blueprint => ({
  parts: parts.map(([id, x, y]) => ({ id, x, y })),
});

export const SHEDS = car(
  ['wheel-small', 1, 0], ['brick-2x1', 1, 1], ['brick-2x1', 3, 1], ['brick-2x1', 5, 1],
  ['motor-small', 1, 2], ['battery-small', 5, 2], ['seat', 4, 2],
);

/** SHEDS with the seat on the battery. */
export const TUMBLES = car(
  ['wheel-small', 1, 0], ['brick-2x1', 1, 1], ['brick-2x1', 3, 1], ['brick-2x1', 5, 1],
  ['motor-small', 1, 2], ['battery-small', 5, 2], ['seat', 5, 3],
);

export const CRASHES = car(
  ['wheel-small', 1, 0], ['brick-2x1', 1, 1], ['brick-2x1', 3, 1], ['brick-2x1', 5, 1],
  ['motor-small', 3, 2], ['battery-small', 1, 2], ['seat', 5, 2], ['brick-2x1', 6, 2],
  ['brick-2x1', 6, 3],
);

export const STRANDED = car(
  ['wheel-small', 3, 0], ['brick-2x1', 3, 1], ['brick-2x1', 5, 1], ['brick-2x1', 7, 1],
  ['motor-small', 7, 2], ['battery-small', 8, 2], ['seat', 3, 2], ['brick-2x1', 4, 2],
  ['brick-2x1', 3, 4], ['brick-2x1', 6, 3],
);

/** All-part cars whose wreck, with tilt held, once tumbled until the run cap. */
export const WRECKS = [
  car(
    ['wheel-t2', 2, 0], ['brick-2x1', 2, 1], ['brick-2x1', 4, 1], ['brick-2x1', 6, 1],
    ['motor-t2', 6, 0], ['battery-small', 4, 0], ['seat', 7, 2], ['wheel-small', 8, 3],
    ['bumper-t1', 5, 2], ['rocket-t1', 1, 1], ['wheel-t2', 1, 2], ['rocket-t2', 2, 2],
  ),
  car(
    ['wheel-t2', 1, 0], ['brick-2x1', 1, 1], ['brick-2x1', 3, 1], ['brick-2x1', 5, 1],
    ['motor-t3', 4, 2], ['battery-t1', 4, 3], ['seat', 6, 2], ['wheel-t3', 4, 0],
    ['wheel-t3', 7, 3], ['wheel-t3', 5, 2], ['wheel-small', 2, 0], ['wheel-t3', 0, 0],
    ['rocket-t3', 0, 1],
  ),
];
