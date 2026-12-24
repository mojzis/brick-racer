/** R13: what a ride changes on its track, and what it leaves alone. */
import { describe, expect, it } from 'vitest';
import { MEADOW, TRACKS, type Track } from '../src/data/tracks';
import { rideTrack } from '../src/sim/ride';
import { buildGround } from '../src/sim/terrain';
import { groundAt } from '../src/render/ground-line';

const HIGHEST = 2 ** 32 - 1;
const upTo = (last: number) => Array.from({ length: last }, (_, i) => i + 1);
const SEEDS = [...upTo(200), HIGHEST];

/** Every x a feature names that is no point of the track, or that was named before. */
function wrongPoints({ points, features }: Track): number[] {
  const free = new Set(points.map(([x]) => x));
  return features.flatMap(({ at }) => at).filter((x) => !free.delete(x));
}

/** The largest difference in height between two grounds, looked at every 0.25 m. */
function apart(a: Track, b: Track): number {
  const [one, other] = [buildGround(a), buildGround(b)];
  let most = 0;
  for (let x = 0; x <= a.length_m; x += 0.25) {
    most = Math.max(most, Math.abs(groundAt(one, x) - groundAt(other, x)));
  }
  return most;
}

describe('R13 track data', () => {
  it('R13 every feature names points of its track, each point once, in rising x', () => {
    for (const track of TRACKS) {
      expect(track.features.length, track.id).toBeGreaterThan(0);
      expect(wrongPoints(track), track.id).toEqual([]);
      const all = track.features.flatMap(({ at }) => at);
      expect(all, track.id).toEqual([...all].sort((a, b) => a - b));
    }
  });

  it('R13 a feature at an x without a point, or a point in two features, is noticed', () => {
    expect(wrongPoints({ ...MEADOW, features: [{ at: [36, 37], up_m: 0.1 }] })).toEqual([37]);
    const twice = [{ at: [36], up_m: 0.1 }, { at: [36, 63], up_m: 0.1 }];
    expect(wrongPoints({ ...MEADOW, features: twice })).toEqual([36]);
  });
});

describe.each(TRACKS)('R13 rides on the $id track', (track) => {
  it('R13 seed 0 is the declared track', () => {
    expect(rideTrack(track, 0)).toBe(track);
  });

  it('R13 the same seed gives the same ride', () => {
    for (const seed of [1, 77, HIGHEST]) {
      expect(rideTrack(track, seed)).toEqual(rideTrack(track, seed));
    }
  });

  it('R13 20 seeds give 20 grounds, each at least 0.1 m off the declared one somewhere', () => {
    const rides = upTo(20).map((seed) => rideTrack(track, seed));
    expect(new Set(rides.map((ride) => JSON.stringify(buildGround(ride)))).size).toBe(20);
    for (const ride of rides) {
      expect(apart(ride, track), `seed ${ride.bumps.seed}`).toBeGreaterThanOrEqual(0.1);
    }
  });

  it('R13 the bumps differ too, where no feature moves', () => {
    const still = { ...track, features: [] };
    const grounds = upTo(20).map((seed) => JSON.stringify(buildGround(rideTrack(still, seed))));
    expect(new Set(grounds).size).toBe(20);
  });

  it('R13 shape and length stay, and each feature moves as one within its range', () => {
    const before = structuredClone(track);
    for (const seed of SEEDS) {
      const ride = rideTrack(track, seed);
      const { points, bumps, ...rest } = ride;
      const { points: declared, bumps: declaredBumps, ...declaredRest } = track;
      expect(rest).toEqual(declaredRest);
      expect(bumps).toEqual({ ...declaredBumps, seed });
      expect(points).toHaveLength(declared.length);
      expect(points.flat().every(Number.isFinite)).toBe(true);
      expect(buildGround(ride).every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))).toBe(true);
      points.slice(1).forEach(([x], i) => {
        expect(x - points[i]![0], `seed ${seed} at ${x}`).toBeGreaterThanOrEqual(0.5);
      });
      points.forEach(([x, y], i) => {
        const [fromX, fromY] = declared[i]!;
        const feature = track.features.find(({ at }) => at.includes(fromX));
        if (!feature || fromX <= 14 || i === points.length - 1) {
          expect([x, y], `seed ${seed}`).toEqual([fromX, fromY]);
          return;
        }
        expect(Math.abs(y - fromY)).toBeLessThanOrEqual((feature.up_m ?? 0) + 1e-9);
        expect(Math.abs(x - fromX)).toBeLessThanOrEqual((feature.along_m ?? 0) + 1e-9);
        const first = declared.findIndex(([at]) => at === feature.at[0]);
        expect(y - fromY).toBeCloseTo(points[first]![1] - declared[first]![1], 9);
        expect(x - fromX).toBeCloseTo(points[first]![0] - declared[first]![0], 9);
      });
    }
    expect(track).toEqual(before);
  });

  it('R13 over 200 seeds every feature uses at least 80 % of its range on both sides', () => {
    const rides = upTo(200).map((seed) => rideTrack(track, seed));
    for (const { at, up_m = 0, along_m = 0 } of track.features) {
      const i = track.points.findIndex(([x]) => x === at[0]);
      [along_m, up_m].forEach((range, axis) => {
        const moved = rides.map((ride) => ride.points[i]![axis]! - track.points[i]![axis]!);
        expect(Math.max(...moved), `${at[0]}`).toBeGreaterThanOrEqual(0.8 * range);
        expect(Math.min(...moved), `${at[0]}`).toBeLessThanOrEqual(-0.8 * range);
      });
    }
  });

  it('R13 the first feature does not move in step with the first bumps', () => {
    // On level ground the first bump shows the first number of its stream.
    const flat = { ...track, points: [[-3, 0], [14, 0], [400, 0]] as const, features: [] };
    const first = track.features[0]!;
    const i = track.points.findIndex(([x]) => x === first.at[0]);
    const pairs = upTo(200).map((seed) => {
      const bump = buildGround(rideTrack(flat, seed)).find((p) => p.y !== 0)!;
      const up = rideTrack(track, seed).points[i]![1] - track.points[i]![1];
      return [bump.y / track.bumps.height_m, up / first.up_m!] as const;
    });
    const same = pairs.filter(([bump, up]) => Math.abs(bump - up) < 0.01).length;
    expect(same).toBeLessThan(20);
  });
});
