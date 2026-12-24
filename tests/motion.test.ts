import { expect, test } from 'vitest';
import { MOTION_MS, poseAt } from '../src/render/motion';

const SHARES = Array.from({ length: 201 }, (_, i) => i / 200);

test('motion: both start and end at rest, also outside their time', () => {
  for (const kind of ['snap', 'wobble'] as const) {
    for (const share of [-1, 0, 1, 7]) expect(poseAt(kind, share)).toEqual({ scale: 1, shift: 0 });
    for (const share of [0.001, 0.999]) {
      const { scale, shift } = poseAt(kind, share);
      expect(scale).toBeCloseTo(1, 2);
      expect(shift).toBeCloseTo(0, 2);
    }
  }
});

test('motion: a snap grows by at most 12 % and stays in place', () => {
  const poses = SHARES.map((share) => poseAt('snap', share));
  const peak = Math.max(...poses.map((p) => p.scale));
  expect(peak).toBeGreaterThan(1.05);
  expect(peak).toBeLessThanOrEqual(1.12);
  expect(Math.min(...poses.map((p) => p.scale))).toBeGreaterThan(0.9);
  expect(poses.every((p) => p.shift === 0)).toBe(true);
});

test('motion: a wobble goes about a tenth of a cell to both sides', () => {
  const poses = SHARES.map((share) => poseAt('wobble', share));
  const shifts = poses.map((p) => p.shift);
  expect(Math.max(...shifts)).toBeCloseTo(0.1, 1);
  expect(Math.max(...shifts)).toBeLessThanOrEqual(0.12);
  expect(Math.min(...shifts)).toBeLessThan(-0.05);
  expect(poses.every((p) => p.scale === 1)).toBe(true);
});

test('motion: short', () => {
  expect(MOTION_MS.snap).toBeGreaterThanOrEqual(150);
  expect(MOTION_MS.wobble).toBeGreaterThanOrEqual(200);
  for (const ms of Object.values(MOTION_MS)) expect(ms).toBeLessThanOrEqual(250);
});
