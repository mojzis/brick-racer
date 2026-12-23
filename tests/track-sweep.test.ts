/** R8: random legal cars on the new tracks, every control held: every run ends. */
import { describe, expect, it } from 'vitest';
import { TRACKS } from '../src/data/tracks';
import { coinsFor } from '../src/game/coins';
import { checkCar } from '../src/sim/check-car';
import { seededRandom } from '../src/sim/random';
import { createRace } from '../src/sim/race';
import { randomCar } from './random-car';

const CARS = 30;

describe('track sweep', () => {
  it.each(TRACKS.slice(1))(
    'track sweep: every random car ends normally on the $id track',
    { timeout: 120_000 },
    (track) => {
      const random = seededRandom(1);
      let raced = 0;
      let finished = 0;
      let most = 0;
      for (let tries = 0; raced < CARS && tries < 1000; tries++) {
        const car = randomCar(random);
        if (!checkCar(car).ok) continue;
        raced++;
        for (const tilt of [0, 1, -1] as const) {
          const note = `tilt ${tilt} ${JSON.stringify(car)}`;
          const race = createRace({ blueprint: car, track });
          let steps = 0;
          while (!race.result) {
            race.step({ gas: true, brake: false, tilt, rocket: true });
            if (++steps % 30 !== 0 && !race.result) continue;
            const view = race.view();
            const values = view.parts.flatMap((p) => [p.x_m, p.y_m, p.angle_rad]);
            values.push(view.distance_m, view.speed_m_s, view.battery, view.rocket?.fuel ?? 0);
            expect(values.every(Number.isFinite), note).toBe(true);
          }
          const coins = coinsFor(race.result);
          expect(coins.flips, note).toBeLessThanOrEqual(150);
          most = Math.max(most, coins.total);
          if (race.result.finished) finished++;
        }
      }
      // Reported, not asserted.
      console.log(`track sweep, ${track.id}: ${finished} finishes, largest total ${most} coins`);
      expect(raced).toBe(CARS);
      expect(finished).toBeGreaterThan(0);
    },
  );
});
