/** The last three tracks against the reference builds, 20 rides each (bot driver). */
import { describe, expect, it } from 'vitest';
import { BEACH, ISLANDS, VOLCANO } from '../src/data/bird-tracks';
import { CLIFFS_REF, MOON_REF } from './cars';
import { finishedOf, ridesOn, upgradedWith } from './drive';

const ALL = Array.from({ length: 20 }, (_, i) => i + 1);

describe('bird tracks, reference builds', () => {
  it.each([
    ['moon', MOON_REF, BEACH],
    ['cliffs', CLIFFS_REF, VOLCANO],
    ['moon', MOON_REF, ISLANDS],
  ])('C10 the build of the %s finishes 20 of 20 rides', { timeout: 60_000 }, (_, car, on) => {
    expect(finishedOf(car, ridesOn(on)), on.id).toEqual(ALL);
  });

  it.each([
    ['the moon', MOON_REF, VOLCANO],
    ['the junkyard', upgradedWith('wheel-t1', 'motor-t1', 'battery-t2'), ISLANDS],
  ])('C9 C11 the build of %s finishes no ride of a track it was not made for', { timeout: 60_000 }, (_, car, on) => {
    expect(finishedOf(car, ridesOn(on)), on.id).toEqual([]);
  });

  it('C9 the build of the junkyard fails most rides of the volcano', { timeout: 60_000 }, () => {
    const car = upgradedWith('wheel-t1', 'motor-t1', 'battery-t2');
    expect(20 - finishedOf(car, ridesOn(VOLCANO)).length).toBeGreaterThanOrEqual(11);
  });
});
