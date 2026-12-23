import { describe, expect, it } from 'vitest';
import { coinsFor } from '../src/game/coins';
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
    ['10 m', { distance_m: 10 }, 10],
    ['129.9 m', { distance_m: 129.9 }, 120],
    ['a finish with 1.97 s of air', { distance_m: 200, finished: true, airtime_s: 1.97 }, 310],
    ['the same with a flip', { distance_m: 200, finished: true, airtime_s: 1.97, flips: 1 }, 360],
  ])('coins for %s', (_name, over, total) => {
    expect(coinsFor(run(over)).total).toBe(total);
  });

  it('coins are split by source', () => {
    const split = coinsFor(run({ distance_m: 200, finished: true, airtime_s: 2.5, flips: 2 }));
    expect(split).toEqual({ distance: 200, air: 20, flips: 100, finish: 100, place: 0, total: 420 });
  });

  it.each([
    [0, 0],
    [1, 50],
    [3, 150],
    [4, 150],
    [15, 150],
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
    expect(coinsFor(run({ airtime_s })).air).toBe(10);
  });
});
