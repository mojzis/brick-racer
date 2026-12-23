import { describe, expect, it } from 'vitest';
import { applyResult, newProgress } from '../src/game/progress';
import type { SimResult } from '../src/sim/race';

const run = (distance_m: number): SimResult => ({
  distance_m,
  time_s: null,
  finished: false,
  airtime_s: 0,
  flips: 0,
  end: 'battery',
});

describe('progress', () => {
  it('adds coins and keeps the best distance', () => {
    const first = applyResult(newProgress(), 'meadow', run(42));
    expect(first).toMatchObject({ newBest: true, run: { coins: 40, place: null, distance_m: 42 } });
    const second = applyResult(first.progress, 'meadow', run(25));
    expect(second.newBest).toBe(false);
    expect(second.progress).toEqual({ coins: 60, best_m: { meadow: 42 }, best_s: {} });
  });

  it('calls only a strictly farther run a new best', () => {
    const { progress } = applyResult(newProgress(), 'meadow', run(42));
    expect(applyResult(progress, 'meadow', run(42)).newBest).toBe(false);
    expect(applyResult(progress, 'meadow', run(42.1)).newBest).toBe(true);
    expect(applyResult(newProgress(), 'meadow', run(0)).newBest).toBe(false);
    // Settling on the wheels, shown as "0 m".
    expect(applyResult(newProgress(), 'meadow', run(0.002)).newBest).toBe(false);
  });

  it('keeps records per track and leaves the input alone', () => {
    const start = newProgress();
    const { progress } = applyResult(start, 'meadow', run(42));
    expect(applyResult(progress, 'hills', run(10)).progress.best_m).toEqual({ meadow: 42, hills: 10 });
    expect(start).toEqual({ coins: 0, best_m: {}, best_s: {} });
  });
});
