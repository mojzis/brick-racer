import { describe, expect, it } from 'vitest';
import { MEADOW, type Track } from '../src/data/tracks';
import { buildGround } from '../src/sim/terrain';

const reseeded: Track = { ...MEADOW, bumps: { ...MEADOW.bumps, seed: MEADOW.bumps.seed + 1 } };

describe('terrain', () => {
  const ground = buildGround(MEADOW);

  it('gives the same ground for the same seed', () => {
    expect(buildGround(MEADOW)).toEqual(ground);
  });

  it('gives other ground for another seed', () => {
    expect(buildGround(reseeded)).not.toEqual(ground);
  });

  it('runs strictly left to right', () => {
    ground.slice(1).forEach((point, i) => expect(point.x).toBeGreaterThan(ground[i]!.x));
  });

  it('is flat at the start', () => {
    const start = ground.filter((point) => point.x <= 10);
    expect(start.length).toBeGreaterThan(5);
    expect(start.every((point) => point.y === 0)).toBe(true);
    expect(ground[0]!.x).toBeLessThan(0);
  });

  it('is about 200 m and reaches past the finish', () => {
    expect(MEADOW.length_m).toBe(200);
    // The seat starts a few metres right of x = 0.
    expect(ground.at(-1)!.x).toBeGreaterThan(MEADOW.length_m + 10);
  });
});
