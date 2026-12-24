/** R13: whoever finishes a track finishes every ride on it, and nobody else (bot driver). */
import { describe, expect, it } from 'vitest';
import { PRICES } from '../src/data/economy';
import { MEADOW, TRACKS, type Track } from '../src/data/tracks';
import { coinsFor } from '../src/game/coins';
import { runBot } from '../src/sim/bot';
import type { SimResult } from '../src/sim/race';
import { REF, UPGRADED } from './cars';
import { finishedOf, ridesOn, upgradedWith } from './drive';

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

  it('C6 R13 three runs on any of them buy the tier-1 motor and wheels', TIMEOUT, () => {
    const cheapest = (tier: 0 | 2) => Math.min(...Object.values(PRICES).map((p) => p[tier]));
    for (const result of ends()) {
      const coins = coinsFor(result).total;
      expect(coins).toBeGreaterThanOrEqual(cheapest(0));
      expect(coins).toBeLessThan(cheapest(2));
      expect(3 * coins).toBeGreaterThanOrEqual(PRICES.motor[0] + 2 * PRICES.wheel[0]);
    }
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
