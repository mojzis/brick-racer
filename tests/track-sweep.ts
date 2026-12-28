/** R8: random legal cars, every control held: every run ends. One file per track, so that they run side by side. */
import { describe, expect, it } from 'vitest';
import type { Track } from '../src/data/tracks';
import { coinsFor } from '../src/game/coins';
import { checkCar } from '../src/sim/check-car';
import { seededRandom } from '../src/sim/random';
import { createRace } from '../src/sim/race';
import { randomCar } from './random-car';

const CARS = 30;

/** `reached` fails if no car gets far enough for the sweep to have seen the track. */
export function sweepTrack(track: Track, reached: (seen: { finished: number; best_m: number }) => void): void {
  describe('track sweep', () => {
    it(`track sweep: every random car ends normally on the ${track.id} track`, { timeout: 120_000 }, () => {
      const random = seededRandom(1);
      let raced = 0;
      let finished = 0;
      let best_m = 0;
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
            race.step({ gas: true, brake: false, tilt, rocket: true, lift: true });
            if (++steps % 30 !== 0 && !race.result) continue;
            const view = race.view();
            const values = view.parts.flatMap((p) => [p.x_m, p.y_m, p.angle_rad]);
            values.push(view.distance_m, view.speed_m_s, view.battery, view.rocket?.fuel ?? 0);
            expect(values.every(Number.isFinite), note).toBe(true);
          }
          expect(race.result.end, note).not.toBe('timeout');
          const coins = coinsFor(race.result);
          expect(coins.flips, note).toBeLessThanOrEqual(75);
          most = Math.max(most, coins.total);
          best_m = Math.max(best_m, race.result.distance_m);
          if (race.result.finished) finished++;
        }
      }
      // Reported, not asserted.
      console.log(`track sweep, ${track.id}: ${finished} finishes, best ${Math.floor(best_m)} m, largest total ${most} coins`);
      expect(raced).toBe(CARS);
      reached({ finished, best_m });
    });
  });
}

/** Where no random car, or hardly one, finishes. */
export const farAlong = ({ best_m }: { best_m: number }) => expect(best_m).toBeGreaterThan(300);

export const someFinish = ({ finished }: { finished: number }) => expect(finished).toBeGreaterThan(0);
