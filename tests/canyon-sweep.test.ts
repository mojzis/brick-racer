/** R12: who gets through the canyon (C9, C10). */
import { describe, expect, it } from 'vitest';
import { CANYON } from '../src/data/tracks';
import { REF } from './cars';
import { finishedOf, ridesOn, upgradedWith } from './drive';

const TIMEOUT = { timeout: 60_000 };
const RIDES = ridesOn(CANYON);
const ALL = RIDES.map((ride) => ride.bumps.seed);

describe('R12 canyon ladder', () => {
  it('C10 R12 the reference build of the canyon finishes 20 of 20 rides', TIMEOUT, () => {
    expect(ALL).toHaveLength(20);
    expect(finishedOf(upgradedWith('wheel-t2', 'motor-t1', 'battery-t2'), RIDES)).toEqual(ALL);
  });

  it('C9 R12 the canyon share, C9 also needs tracks 5 and 6: the ladder car finishes none', TIMEOUT, () => {
    expect(finishedOf(upgradedWith('wheel-t1', 'motor-t1', 'battery-t2'), RIDES)).toEqual([]);
  });

  it('C9 R12 the canyon share: the starter car finishes none', TIMEOUT, () => {
    expect(finishedOf(REF, RIDES)).toEqual([]);
  });
});
