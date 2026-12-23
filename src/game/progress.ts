/** Coins and records, in memory. */
import type { SimResult } from '../sim/race';
import { coinsFor, type Coins } from './coins';

export interface Progress {
  coins: number;
  /** Best distance by track id. */
  best_m: Readonly<Partial<Record<string, number>>>;
}

export type RunResult = SimResult & { place: number | null; coins: number };

export interface Applied {
  progress: Progress;
  run: RunResult;
  split: Coins;
  /** Strictly farther than any run on this track before, and at least 1 m: no star for "0 m". */
  newBest: boolean;
}

export const newProgress = (): Progress => ({ coins: 0, best_m: {} });

export function applyResult(progress: Progress, trackId: string, result: SimResult): Applied {
  const split = coinsFor(result);
  const best = progress.best_m[trackId] ?? 0;
  // A car settling on its wheels can creep a few millimetres.
  const newBest = result.distance_m > best && result.distance_m >= 1;
  return {
    progress: {
      coins: progress.coins + split.total,
      best_m: { ...progress.best_m, [trackId]: Math.max(best, result.distance_m) },
    },
    run: { ...result, place: null, coins: split.total },
    split,
    newBest,
  };
}
