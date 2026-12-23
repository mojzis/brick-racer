/** The looks of the tracks as data; `e2e/race-look.spec.ts` checks how they are drawn. */
import { expect, test } from 'vitest';
import { TRACKS } from '../src/data/tracks';
import { PALETTE } from '../src/render/palette';
import { lookOf } from '../src/render/track-look';

const LOOKS = TRACKS.map(({ id }) => [id, lookOf(id)] as const);

const channels = (colour: string) =>
  [1, 3, 5].map((at) => Number.parseInt(colour.slice(at, at + 2), 16) / 255);

/** Relative luminance by WCAG 2. */
function luminance(rgb: number[]): number {
  const [r, g, b] = rgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: number[], b: number[]): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high! + 0.05) / (low! + 0.05);
}

test('backdrop: 2 to 3 layers, the nearer the faster, all slower than the ground', () => {
  for (const [id, { layers }] of LOOKS) {
    expect(layers.length, id).toBeGreaterThanOrEqual(2);
    expect(layers.length, id).toBeLessThanOrEqual(3);
    const speeds = [0, ...layers.map((layer) => layer.speed), 1];
    for (const [i, speed] of speeds.slice(1).entries()) expect(speed, id).toBeGreaterThan(speeds[i]!);
  }
});

test('backdrop: every track has a landmark and a sky of its own', () => {
  expect(new Set(LOOKS.map(([, look]) => look.landmark.kind)).size).toBe(TRACKS.length);
  expect(new Set(LOOKS.map(([, look]) => look.sky.top)).size).toBe(TRACKS.length);
  for (const [, { sky }] of LOOKS) expect(sky.top).not.toBe(sky.low);
});

test('backdrop: the outline of every part stands out from sky, layers and landmark', () => {
  expect(contrast([0, 0, 0], [1, 1, 1])).toBeCloseTo(21);
  const { brick, seat, motor, battery, rubber } = PALETTE;
  for (const [id, { sky, layers, landmark }] of LOOKS) {
    const [top, low] = [channels(sky.top), channels(sky.low)];
    const behind: [string, number[]][] = Array.from({ length: 11 }, (_, i) => [
      `sky ${i / 10}`,
      top.map((c, k) => c + ((low[k]! - c) * i) / 10),
    ]);
    for (const { light, base } of layers) behind.push([light, channels(light)], [base, channels(base)]);
    for (const tone of [landmark.light, landmark.base, landmark.shade]) behind.push([tone, channels(tone)]);
    for (const [name, colour] of behind) {
      for (const { line } of [brick, seat, motor, battery, rubber]) {
        expect(contrast(colour, channels(line)), `${id}: ${name} to ${line}`).toBeGreaterThanOrEqual(3);
      }
    }
  }
});

test('backdrop: the orange of a flame is in no look', () => {
  expect(JSON.stringify(LOOKS)).toContain(PALETTE.meadow.soil);
  expect(JSON.stringify(LOOKS)).not.toContain(PALETTE.flame);
});
