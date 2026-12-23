import { describe, expect, it } from 'vitest';
import { PHYSICS } from '../src/data/physics';
import { frameSteps } from '../src/game/fixed-step';
import { seededRandom } from '../src/sim/random';

/** Feeds the frames through and counts the steps. */
function total(frames: number[]): number {
  let carry_s = 0;
  let steps = 0;
  for (const elapsed of frames) {
    const frame = frameSteps(carry_s, elapsed);
    expect(frame.share).toBeGreaterThanOrEqual(0);
    expect(frame.share).toBeLessThan(1);
    carry_s = frame.carry_s;
    steps += frame.steps;
  }
  return steps;
}

describe('fixed step', () => {
  it('takes the same number of steps however the time is split into frames', () => {
    expect(total(Array(600).fill(1 / 60))).toBe(600);
    expect(total(Array(300).fill(1 / 30))).toBe(600);
    expect(total(Array(1440).fill(1 / 144))).toBe(600);
    const random = seededRandom(1);
    const frames: number[] = [];
    let left = 10;
    while (left > 0) {
      const frame = Math.min(left, random() * 0.09);
      frames.push(frame);
      left -= frame;
    }
    expect(total(frames)).toBe(600);
  });

  it('caps the catch-up and drops the rest', () => {
    const slow = frameSteps(0, 60);
    expect(slow).toEqual({ steps: PHYSICS.maxStepsPerFrame, carry_s: 0, share: 0 });
  });

  it('takes no step for no time or time running backwards', () => {
    expect(frameSteps(0, 0).steps).toBe(0);
    expect(frameSteps(0, -1)).toEqual({ steps: 0, carry_s: 0, share: 0 });
  });
});
