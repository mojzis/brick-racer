/** R12: every run on the canyon ends; in a file of its own so that it runs beside `canyon-sweep.test.ts`. */
import { expect, it } from 'vitest';
import { CANYON } from '../src/data/tracks';
import { botControls } from '../src/sim/bot';
import { checkCar } from '../src/sim/check-car';
import { createRace, type Controls, type Race } from '../src/sim/race';
import { seededRandom } from '../src/sim/random';
import { rideTrack } from '../src/sim/ride';
import type { RunEnd } from '../src/sim/run-end';
import { randomCar } from './random-car';

const held = (tilt: Controls['tilt']) => (): Controls => ({ gas: true, brake: false, tilt, rocket: true });
const DRIVERS: [string, (race: Race) => Controls][] = [
  ['tilt 0', held(0)],
  ['nose up', held(1)],
  ['nose down', held(-1)],
  ['bot', (race) => botControls(race.view())],
];

it('R12 every random car ends its canyon ride normally, however it is driven', { timeout: 120_000 }, () => {
  const random = seededRandom(5);
  const ends: Partial<Record<RunEnd, number>> = {};
  let raced = 0;
  while (raced < 60) {
    const blueprint = randomCar(random);
    if (!checkCar(blueprint).ok) continue;
    raced++;
    const on = rideTrack(CANYON, raced);
    for (const [name, controls] of DRIVERS) {
      const note = `${name}, ride ${raced}, ${JSON.stringify(blueprint)}`;
      const race = createRace({ blueprint, track: on });
      for (let steps = 1; !race.result; steps++) {
        race.step(controls(race));
        if (steps % 30 !== 0 && !race.result) continue;
        const view = race.view();
        const values = view.parts.flatMap((p) => [p.x_m, p.y_m, p.angle_rad]);
        values.push(view.distance_m, view.speed_m_s, view.battery, view.rocket?.fuel ?? 0);
        expect(values.every(Number.isFinite), note).toBe(true);
      }
      expect(race.result.end, note).not.toBe('timeout');
      ends[race.result.end] = (ends[race.result.end] ?? 0) + 1;
    }
  }
  // Else the sweep has not looked at what is new here.
  expect(ends.fall, JSON.stringify(ends)).toBeGreaterThanOrEqual(10);
  expect(ends.finish, JSON.stringify(ends)).toBeGreaterThan(0);
});
