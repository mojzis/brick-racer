/** R12: no reference build is good on all three new tracks (C11). */
import { describe, expect, it } from 'vitest';
import { CLIFFS, MOON, type Track } from '../src/data/tracks';
import type { Blueprint } from '../src/sim/geometry';
import { CLIFFS_REF, MOON_REF } from './cars';
import { finishedOf, ridesOn, upgradedWith } from './drive';

const CANYON_REF = upgradedWith('wheel-t2', 'motor-t1', 'battery-t2');
const PAIRS: [string, string, Blueprint, Track][] = [
  ['canyon', 'cliffs', CANYON_REF, CLIFFS],
  ['canyon', 'moon', CANYON_REF, MOON],
  ['cliffs', 'moon', CLIFFS_REF, MOON],
  ['moon', 'cliffs', MOON_REF, CLIFFS],
];

describe('R12 no car for all new tracks', () => {
  it.each(PAIRS)('C11 R12 the reference build of the %s fails most rides of the %s', { timeout: 60_000 }, (_, on, car, track) => {
    expect(track.id).toBe(on);
    const rides = ridesOn(track);
    expect(rides).toHaveLength(20);
    expect(20 - finishedOf(car, rides).length).toBeGreaterThanOrEqual(11);
  });
});
