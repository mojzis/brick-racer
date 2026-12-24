import { describe, expect, it } from 'vitest';
import { createWheelSteps } from '../src/ui/wheel';

/** The steps of events given as [ms since the one before, deltaY, deltaMode]. */
function steps(...events: [number, number, number?][]): number[] {
  const wheel = createWheelSteps();
  let timeStamp = 0;
  return events.map(([ms, deltaY, deltaMode = 0]) => {
    timeStamp += ms;
    return wheel({ deltaY, deltaMode, timeStamp });
  });
}
const sum = (all: number[]) => all.reduce((a, b) => a + b, 0);
/** A swipe: small deltas that swell and run out, 16 ms apart. */
const swipe = (sign: 1 | -1, most: number): [number, number][] =>
  Array.from({ length: 40 }, (_, i) => [16, sign * Math.max(1, most * Math.sin((Math.PI * i) / 40))]);

describe('R14 the wheel', () => {
  it('R14 is one step per notch, however fast, towards the player is farther', () => {
    expect(steps([0, 100], [5, 100])).toEqual([-1, -1]);
    expect(steps([0, -120], [500, -120], [500, 120])).toEqual([1, 1, -1]);
    // Firefox counts in lines.
    expect(steps([0, 3, 1], [30, -3, 1])).toEqual([-1, 1]);
  });

  it.each([8, 30, 150])('R14 is one step per swipe with deltas up to %i px', (most) => {
    expect(sum(steps(...swipe(1, most)))).toBe(-1);
    expect(sum(steps(...swipe(-1, most)))).toBe(1);
    const [first, ...rest] = swipe(1, most);
    expect(sum(steps(...swipe(1, most), [300, first![1]], ...rest))).toBe(-2);
    // Straight back again.
    expect(steps(...swipe(1, most), ...swipe(-1, most)).filter((s) => s !== 0)).toEqual([-1, 1]);
  });

  it('R14 a touch of the trackpad and a sideways swipe do nothing', () => {
    expect(steps([0, 5], [16, 8], [16, 4])).toEqual([0, 0, 0]);
    expect(steps([0, 0], [16, 0])).toEqual([0, 0]);
  });
});
