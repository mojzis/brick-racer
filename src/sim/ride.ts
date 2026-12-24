/** One ride on a track: the same shape and length, with other bumps and slightly moved features. */
import type { Track } from '../data/tracks';
import { seededRandom } from './random';

/** Keeps the features' random numbers apart from the bumps', which start at the seed itself. */
const FEATURE_STREAM = 0x9e3779b9;

/** Seed 0 is the track as declared, for tests and pictures of it. */
export function rideTrack(track: Track, seed: number): Track {
  if (seed === 0) return track;
  const random = seededRandom(seed ^ FEATURE_STREAM);
  const moves = new Map<number, readonly [along_m: number, up_m: number]>();
  for (const { at, up_m = 0, along_m = 0 } of track.features) {
    // Always two numbers, so that a new range on one feature leaves the others where they are.
    const up = (random() * 2 - 1) * up_m;
    const along = (random() * 2 - 1) * along_m;
    for (const x of at) moves.set(x, [along, up]);
  }
  const { gaps } = track;
  return {
    ...track,
    // A rim is known by its x, so that has to move along.
    ...(gaps && { gaps: gaps.map((x) => x + (moves.get(x)?.[0] ?? 0)) }),
    points: track.points.map(([x, y]) => {
      const [along, up] = moves.get(x) ?? [0, 0];
      return [x + along, y + up] as const;
    }),
    bumps: { ...track.bumps, seed },
  };
}
