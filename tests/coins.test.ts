import { describe, expect, it } from 'vitest';
import { COIN_RATES } from '../src/data/economy';
import { coinsFor, finishPay } from '../src/game/coins';
import type { SimResult } from '../src/sim/race';

const run = (over: Partial<SimResult>): SimResult => ({
  distance_m: 0,
  time_s: null,
  finished: false,
  airtime_s: 0,
  flips: 0,
  end: 'battery',
  ...over,
});

describe('coins', () => {
  it.each([
    ['nothing', {}, 0],
    ['just short of 10 m', { distance_m: 9.9 }, 0],
    ['10 m', { distance_m: 10 }, 5],
    ['129.9 m', { distance_m: 129.9 }, 60],
    ['a finish with 1.97 s of air', { distance_m: 200, finished: true, airtime_s: 1.97 }, 155],
    ['the same with a flip', { distance_m: 200, finished: true, airtime_s: 1.97, flips: 1 }, 180],
  ])('coins for %s', (_name, over, total) => {
    expect(coinsFor(run(over)).total).toBe(total);
  });

  it('coins are split by source', () => {
    const split = coinsFor(run({ distance_m: 200, finished: true, airtime_s: 2.5, flips: 2 }));
    expect(split).toEqual({ distance: 100, air: 10, flips: 50, finish: 50, place: 0, total: 210 });
  });

  it.each([
    [0, 0],
    [1, 25],
    [3, 75],
    [4, 75],
    [15, 75],
  ])('flip cap: %i flips pay %i coins', (flips, paid) => {
    const result = run({ flips });
    expect(coinsFor(result)).toMatchObject({ flips: paid, total: paid });
    expect(result.flips).toBe(flips);
  });

  it('coins for air need a full second', () => {
    expect(coinsFor(run({ airtime_s: 0.99 })).air).toBe(0);
    // Sixty steps of 1/60 s, which add up to a hair under 1.
    let airtime_s = 0;
    for (let i = 0; i < 60; i++) airtime_s += 1 / 60;
    expect(coinsFor(run({ airtime_s })).air).toBe(5);
  });

  it('R15 a track finished before pays 40 % of every source', () => {
    const all = { distance_m: 200, finished: true, airtime_s: 2.5, flips: 4 };
    const split = { distance: 40, air: 4, flips: 30, finish: 20 };
    expect(coinsFor(run(all), null, true)).toEqual({ ...split, place: 0, total: 94 });
    expect(coinsFor(run(all), 1, true)).toEqual({ ...split, place: 20, total: 114 });
    expect(coinsFor(run(all), 2, true)).toEqual({ ...split, place: 12, total: 106 });
    expect(coinsFor(run(all), 3, true)).toEqual({ ...split, place: 6, total: 100 });
    expect(coinsFor(run(all), 4, true)).toEqual({ ...split, place: 0, total: 94 });
  });

  it('R15 a finish with 1.97 s of air pays 155 the first time and 62 after that', () => {
    const result = run({ distance_m: 200, finished: true, airtime_s: 1.97 });
    expect(coinsFor(result, null, false).total).toBe(155);
    expect(coinsFor(result, null, true).total).toBe(62);
  });

  it.each([
    [false, 50],
    [true, 20],
  ])('R15 the finish pay shown is the one paid, finished before: %s', (finishedBefore, coins) => {
    expect(finishPay(finishedBefore)).toBe(coins);
    const run200 = run({ distance_m: 200, finished: true });
    expect(coinsFor(run200, null, finishedBefore).finish).toBe(coins);
  });

  it('R15 a crash on a finished track pays 40 % too', () => {
    const result = run({ distance_m: 57, airtime_s: 1, end: 'head' });
    expect(coinsFor(result, null, true)).toMatchObject({ distance: 10, air: 2, finish: 0, total: 12 });
  });

  it('R15 every rate times the replay share is whole', () => {
    const { distance, perAirSecond, perFlip, finish, place, replayPercent } = COIN_RATES;
    expect(Number.isInteger(replayPercent)).toBe(true);
    for (const rate of [distance.coins, perAirSecond, perFlip, finish, ...place]) {
      expect(Number.isInteger(rate) && rate > 0).toBe(true);
      expect((rate * replayPercent) % 100, `rate ${rate}`).toBe(0);
    }
  });
});
