/** R12: a car that goes over backwards says so, so that the results can show it. */
import { describe, expect, it } from 'vitest';
import { MOON } from '../src/data/tracks';
import { createRace } from '../src/sim/race';
import { rideTrack } from '../src/sim/ride';
import { hasTippedBack, levelAt } from '../src/sim/tip';
import { CLIFFS_REF } from './cars';
import { finish, GAS, upgradedWith } from './drive';

/** Turns through the angles in small steps, and says whether the last one is over backwards. */
function over(...angles: number[]): boolean {
  let [level, angle] = [0, 0];
  for (const to of angles) {
    const from = angle;
    for (let i = 1; i <= 100; i++) {
      angle = from + ((to - from) * i) / 100;
      level = levelAt(level, angle);
    }
  }
  return hasTippedBack(level, angle);
}
const FLIP = 2 * Math.PI;

describe('R12 tipped over backwards', () => {
  it.each([
    ['nose up and over', [2.7], true],
    ['nose down and over', [-2.4], false],
    ['far over forwards, which wrapped would be backwards', [-3.2], false],
    ['backwards after a flip backwards', [FLIP, FLIP + 2.7], true],
    ['backwards after two flips forwards', [-2 * FLIP, -2 * FLIP + 2.7], true],
    ['forwards after a flip backwards', [FLIP, FLIP - 2.4], false],
    ['forwards after a flip forwards', [-FLIP, -FLIP - 3.2], false],
    ['still upright', [1.4], false],
  ])('R12 %s', (_, angles, expected) => {
    expect(over(...angles)).toBe(expected);
  });

  it('R12 a strong motor on two wheels takes the car over backwards on the moon', () => {
    const race = createRace({ blueprint: upgradedWith('wheel-t2', 'motor-t2', 'battery-t2'), track: MOON });
    finish(race, GAS);
    expect(race.result).toMatchObject({ end: 'head', tippedBack: true });
  });

  it('R12 a crash onto the nose is none', () => {
    for (const seed of [0, 1, 2]) {
      const race = createRace({ blueprint: CLIFFS_REF, track: rideTrack(MOON, seed) });
      finish(race, GAS);
      expect(race.result!.end).toBe('head');
      expect(race.result).not.toHaveProperty('tippedBack');
    }
  });
});
