import { describe, expect, it } from 'vitest';
import { applyResult, isFinished, isOpen, newProgress, type Progress } from '../src/game/progress';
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
    expect(first).toMatchObject({ newBest: true, run: { coins: 20, place: null, distance_m: 42 } });
    const second = applyResult(first.progress, 'meadow', run(25));
    expect(second.newBest).toBe(false);
    expect(second.progress).toEqual({ coins: 30, best_m: { meadow: 42 }, best_s: {} });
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

describe('R15 replay pay', () => {
  const finish: SimResult = { ...run(200), finished: true, time_s: 20, end: 'finish' };
  const at = (best_m: Progress['best_m']): Progress => ({ coins: 7, best_m, best_s: {} });

  it('R15 the first finish pays in full, every later run on that track 40 %', () => {
    const near = applyResult(newProgress(), 'meadow', run(199.9));
    expect(near.run.coins).toBe(95);
    const first = applyResult(near.progress, 'meadow', finish);
    expect(first.split).toMatchObject({ distance: 100, finish: 50, total: 150 });
    const second = applyResult(first.progress, 'meadow', finish);
    expect(second.split).toMatchObject({ distance: 40, finish: 20, total: 60 });
    expect(second.run.coins).toBe(60);
    expect(second.progress.coins).toBe(95 + 150 + 60);
    // The next track is new.
    expect(applyResult(second.progress, 'hills', run(100)).run.coins).toBe(50);
  });

  it.each(['head', 'quit'] as const)('R15 a run ending with %s on a finished track gets replay pay', (end) => {
    const { split, progress } = applyResult(at({ meadow: 200 }), 'meadow', { ...run(57), end }, 1);
    expect(split).toEqual({ distance: 10, air: 0, flips: 0, finish: 0, place: 20, total: 30 });
    // Coins from before stay, and so does the record.
    expect(progress).toEqual({ coins: 37, best_m: { meadow: 200 }, best_s: {} });
  });

  it('R15 finished goes by best_m alone: no time needed, and not a hair short', () => {
    expect(isFinished({ meadow: 200 }, 'meadow')).toBe(true);
    expect(isFinished({ meadow: 199.99 }, 'meadow')).toBe(false);
    expect(isFinished({}, 'meadow')).toBe(false);
    expect(applyResult(at({ meadow: 199.99 }), 'meadow', run(100)).run.coins).toBe(50);
    const timed = { ...at({ meadow: 150 }), best_s: { meadow: 20 } };
    expect(applyResult(timed, 'meadow', run(100)).run.coins).toBe(50);
    expect(isOpen({ meadow: 200 }, 'hills')).toBe(true);
    expect(isOpen({ meadow: 199.99 }, 'hills')).toBe(false);
  });

  it.each(['nowhere', 'constructor', '__proto__'])('R15 the unknown track %s is never finished', (id) => {
    const best_m = Object.fromEntries([[id, 9999]]);
    expect(isFinished(best_m, id)).toBe(false);
    expect(applyResult(at(best_m), id, run(100)).run.coins).toBe(50);
  });

  it('R15 the input is not changed', () => {
    const before = at({ meadow: 200 });
    applyResult(before, 'meadow', finish);
    expect(before).toEqual({ coins: 7, best_m: { meadow: 200 }, best_s: {} });
  });
});
