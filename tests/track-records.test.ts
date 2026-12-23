/** R8: best distance, best time and which tracks are open. */
import { describe, expect, it } from 'vitest';
import { applyResult, isOpen, newProgress, type Progress } from '../src/game/progress';
import type { SimResult } from '../src/sim/race';

const finished = (time_s: number, distance_m = 200): SimResult => ({
  distance_m,
  time_s,
  finished: true,
  airtime_s: 0,
  flips: 0,
  end: 'finish',
});
const stopped = (distance_m: number): SimResult => ({
  ...finished(0, distance_m),
  time_s: null,
  finished: false,
  end: 'battery',
});
const open = (best_m: Progress['best_m']) =>
  ['meadow', 'hills', 'junkyard'].filter((id) => isOpen(best_m, id));

describe('track records', () => {
  it('track records: a best time comes only from a finished run', () => {
    const applied = applyResult(newProgress(), 'meadow', stopped(199));
    expect(applied).toMatchObject({ newBest: true, newBestTime: false });
    expect(applied.progress.best_s).toEqual({});
  });

  it('track records: only a strictly faster run changes the time', () => {
    const first = applyResult(newProgress(), 'meadow', finished(25));
    expect(first).toMatchObject({ newBest: true, newBestTime: true });
    for (const time of [25, 30]) {
      const slower = applyResult(first.progress, 'meadow', finished(time));
      expect(slower).toMatchObject({ newBest: false, newBestTime: false });
      expect(slower.progress.best_s).toEqual({ meadow: 25 });
    }
    const faster = applyResult(first.progress, 'meadow', finished(21));
    expect(faster).toMatchObject({ newBest: false, newBestTime: true });
    expect(faster.progress.best_s).toEqual({ meadow: 21 });
  });

  it('track records: distance and time are kept per track', () => {
    const meadow = applyResult(newProgress(), 'meadow', finished(21)).progress;
    const both = applyResult(meadow, 'hills', finished(30, 250)).progress;
    expect(both.best_m).toEqual({ meadow: 200, hills: 250 });
    expect(both.best_s).toEqual({ meadow: 21, hills: 30 });
  });

  it('track records: a track opens at exactly the length of the one before', () => {
    expect(open({})).toEqual(['meadow']);
    expect(open({ meadow: 199.99 })).toEqual(['meadow']);
    expect(open({ meadow: 200 })).toEqual(['meadow', 'hills']);
    expect(open({ meadow: 200, hills: 249.99 })).toEqual(['meadow', 'hills']);
    expect(open({ meadow: 200, hills: 250 })).toEqual(['meadow', 'hills', 'junkyard']);
  });

  it('track records: the hills alone do not count for the meadow', () => {
    expect(open({ hills: 250 })).toEqual(['meadow', 'junkyard']);
    expect(applyResult(newProgress(), 'hills', finished(30, 250)).progress.best_m).toEqual({
      hills: 250,
    });
  });

  it('track records: ids that are not tracks open nothing', () => {
    const best_m = Object.fromEntries([['__proto__', 999], ['toString', 999]]);
    expect(open(best_m)).toEqual(['meadow']);
    for (const id of ['__proto__', 'toString', 'nope']) expect(isOpen(best_m, id), id).toBe(false);
  });
});
