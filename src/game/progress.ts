/** Coins and records, in memory. */
import { TRACKS } from '../data/tracks';
import type { SimResult } from '../sim/race';
import { coinsFor, type Coins } from './coins';

export interface Progress {
  coins: number;
  /** Best distance by track id. */
  best_m: Readonly<Partial<Record<string, number>>>;
  /** Best time of a finished run by track id. */
  best_s: Readonly<Partial<Record<string, number>>>;
}

export type RunResult = SimResult & { place: number | null; coins: number };

export interface Applied {
  progress: Progress;
  run: RunResult;
  split: Coins;
  /** Strictly farther than any run on this track before, and at least 1 m: no star for "0 m". */
  newBest: boolean;
  /** Finished strictly faster than before, or for the first time. */
  newBestTime: boolean;
}

export const newProgress = (): Progress => ({ coins: 0, best_m: {}, best_s: {} });

/** The record of a track; only what is really stored under that id. */
export const recordOf = (records: Progress['best_m'], trackId: string): number | undefined =>
  Object.hasOwn(records, trackId) ? records[trackId] : undefined;

/** Whether a track was ever driven to its end. Not from `best_s`: older saves lack the time. */
export function isFinished(best_m: Progress['best_m'], trackId: string): boolean {
  const track = TRACKS.find(({ id }) => id === trackId);
  return !!track && (recordOf(best_m, trackId) ?? 0) >= track.length_m;
}

/** The first track is open; each other one once the track before it was driven to its end. */
export function isOpen(best_m: Progress['best_m'], trackId: string): boolean {
  const at = TRACKS.findIndex((track) => track.id === trackId);
  if (at <= 0) return at === 0;
  return isFinished(best_m, TRACKS[at - 1]!.id);
}

export function applyResult(
  progress: Progress,
  trackId: string,
  result: SimResult,
  place: number | null = null,
): Applied {
  const split = coinsFor(result, place, isFinished(progress.best_m, trackId));
  const best = progress.best_m[trackId] ?? 0;
  // A car settling on its wheels can creep a few millimetres.
  const newBest = result.distance_m > best && result.distance_m >= 1;
  const time = result.finished ? result.time_s : null;
  const newBestTime = time !== null && time < (recordOf(progress.best_s, trackId) ?? Infinity);
  return {
    progress: {
      coins: progress.coins + split.total,
      best_m: { ...progress.best_m, [trackId]: Math.max(best, result.distance_m) },
      best_s: newBestTime ? { ...progress.best_s, [trackId]: time } : progress.best_s,
    },
    run: { ...result, place, coins: split.total },
    split,
    newBest,
    newBestTime,
  };
}
