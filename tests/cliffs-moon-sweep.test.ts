/**
 * R12: who gets over the cliffs and through the moon's craters (C9, C10). C10 of the cliffs is in
 * `ride-rivals-sweep-cliffs.test.ts`, the canyon's share in `canyon-sweep.test.ts`, C11 in
 * `new-tracks-sweep.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { CLIFFS, MOON } from '../src/data/tracks';
import { MOON_REF } from './cars';
import { finishedOf, ridesOn, upgradedWith } from './drive';

const TIMEOUT = { timeout: 60_000 };

describe('R12 cliffs and moon ladder', () => {
  it.each([CLIFFS, MOON])('C9 R12 the ladder car finishes no ride of the $id', TIMEOUT, (track) => {
    const rides = ridesOn(track);
    expect(rides).toHaveLength(20);
    expect(finishedOf(upgradedWith('wheel-t1', 'motor-t1', 'battery-t2'), rides)).toEqual([]);
  });

  it('C10 R12 the reference build of the moon finishes 20 of 20 rides', TIMEOUT, () => {
    const rides = ridesOn(MOON);
    expect(finishedOf(MOON_REF, rides)).toEqual(rides.map((ride) => ride.bumps.seed));
  });
});
