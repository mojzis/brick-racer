/** R12: who gets through the canyon (C9, C10). */
import { describe, expect, it } from 'vitest';
import type { PartId } from '../src/data/parts';
import { CANYON } from '../src/data/tracks';
import { runBot } from '../src/sim/bot';
import type { Blueprint } from '../src/sim/geometry';
import { REF, UPGRADED } from './cars';
import { ridesOn, swap } from './drive';

const TIMEOUT = { timeout: 60_000 };
const RIDES = ridesOn(CANYON);
const ALL = RIDES.map((ride) => ride.bumps.seed);

/** `UPGRADED` with other wheels, motor and battery. */
const car = (wheel: PartId, motor: PartId, battery: PartId): Blueprint =>
  swap(swap(swap(UPGRADED, 'wheel-t1', wheel), 'motor-t1', motor), 'battery-small', battery);

/** The seeds of the rides a car finishes. */
const finished = (blueprint: Blueprint) =>
  RIDES.filter((ride) => runBot(blueprint, ride).finished).map((ride) => ride.bumps.seed);

describe('R12 canyon ladder', () => {
  it('C10 R12 the reference build of the canyon finishes 20 of 20 rides', TIMEOUT, () => {
    expect(ALL).toHaveLength(20);
    expect(finished(car('wheel-t2', 'motor-t1', 'battery-t2'))).toEqual(ALL);
  });

  it('C9 R12 the canyon share, C9 also needs tracks 5 and 6: the ladder car finishes none', TIMEOUT, () => {
    expect(finished(car('wheel-t1', 'motor-t1', 'battery-t2'))).toEqual([]);
  });

  it('C9 R12 the canyon share: the starter car finishes none', TIMEOUT, () => {
    expect(finished(REF)).toEqual([]);
  });
});
