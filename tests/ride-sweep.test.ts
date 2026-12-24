/** R13: whoever finishes a track finishes every ride on it, and nobody else (bot driver). */
import { describe, expect, it } from 'vitest';
import { MEADOW, TRACKS, type Track } from '../src/data/tracks';
import { coinsFor } from '../src/game/coins';
import { runBot } from '../src/sim/bot';
import type { SimResult } from '../src/sim/race';
import { REF, UPGRADED } from './cars';
import { finishedOf, ridesOn, upgradedWith } from './drive';
import { expectC6Coins } from './economy-bounds';

const [, HILLS, JUNKYARD] = TRACKS as [Track, Track, Track];
const TIMEOUT = { timeout: 60_000 };

const ALL = ridesOn(MEADOW).map((ride) => ride.bumps.seed);

describe('C12 R13 starter car on 20 meadow rides', () => {
  const runs = ridesOn(MEADOW).map((ride) => () => runBot(REF, ride));
  let results: SimResult[] | undefined;
  const ends = () => (results ??= runs.map((run) => run()));

  it('C12 R13 it finishes none and gets at least 30 % on each', TIMEOUT, () => {
    expect(ends()).toHaveLength(20);
    for (const { finished: done, distance_m, end } of ends()) {
      expect(done).toBe(false);
      expect(end).not.toBe('timeout');
      expect(distance_m).toBeGreaterThanOrEqual(60);
    }
  });

  it('C12 R13 the tier-1 upgrade finishes the same rides', TIMEOUT, () => {
    expect(finishedOf(UPGRADED, ridesOn(MEADOW))).toEqual(ALL);
  });

  it('C6 R13 one run on any of them is short of a tier-1 motor, six buy it and both wheels', TIMEOUT, () => {
    expect(ends()).toHaveLength(20);
    for (const result of ends()) expectC6Coins(coinsFor(result).total);
  });
});

describe('R13 reference builds', () => {
  it.each([
    ['hills', HILLS, upgradedWith('wheel-t1', 'motor-t1', 'battery-t1')],
    ['junkyard', JUNKYARD, upgradedWith('wheel-t1', 'motor-t1', 'battery-t2')],
    ['junkyard', JUNKYARD, upgradedWith('wheel-t2', 'motor-t2', 'battery-t1')],
  ])('R13 a reference build of the %s finishes 20 of 20 rides', TIMEOUT, (_, track, build) => {
    expect(finishedOf(build, ridesOn(track))).toEqual(ALL);
  });

  it.each([
    ['hills', HILLS, upgradedWith('wheel-t1', 'motor-t1', 'battery-small')],
    ['junkyard', JUNKYARD, upgradedWith('wheel-t1', 'motor-t1', 'battery-t1')],
  ])('R13 one battery too small finishes no ride of the %s', TIMEOUT, (_, track, build) => {
    expect(finishedOf(build, ridesOn(track))).toEqual([]);
  });
});
