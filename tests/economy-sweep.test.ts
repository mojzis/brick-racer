/** Seeded random starter-inventory cars: none earns enough for tier 3, or for a tier-1 motor, in one run. */
import { expect, it } from 'vitest';
import { PRICES } from '../src/data/economy';
import type { PartId } from '../src/data/parts';
import { MEADOW } from '../src/data/tracks';
import { coinsFor } from '../src/game/coins';
import { newGarage, placePart, type GarageState } from '../src/game/garage';
import { botControls } from '../src/sim/bot';
import { checkCar } from '../src/sim/check-car';
import type { Blueprint } from '../src/sim/geometry';
import { seededRandom } from '../src/sim/random';
import { createRace, type Controls, type RaceView } from '../src/sim/race';

const SEED = 1;
const CARS = 60;

/**
 * A row of bricks on two wheels, then everything else wherever it fits above. Random
 * enough to tip over, sound enough that many drive a long way.
 */
function randomCar(random: () => number): Blueprint {
  const below = (n: number) => Math.floor(random() * n);
  let state: GarageState = newGarage();
  const left = 1 + below(3);
  for (const x of [left, left + 3 + below(3)]) state = placePart(state, 'wheel-small', x, 0);
  for (const x of [left, left + 2, left + 4]) state = placePart(state, 'brick-2x1', x, 1);
  const rest: PartId[] = ['motor-small', 'battery-small', 'seat'];
  for (let i = below(4); i > 0; i--) rest.push('brick-2x1');
  for (const id of rest) {
    for (let attempt = 0; attempt < 200; attempt++) {
      const before = state;
      // Low first: a tall stack tips at the first bump.
      state = placePart(state, id, left - 1 + below(7), 2 + below(attempt < 20 ? 1 : 3));
      if (state !== before) break;
    }
  }
  return state.blueprint;
}

function drive(blueprint: Blueprint, controls: (view: RaceView) => Controls) {
  const race = createRace({ blueprint, track: MEADOW });
  while (!race.result) race.step(controls(race.view()));
  return race.result;
}

it('coins: no random starter car earns a tier-3 price in one run', { timeout: 60_000 }, () => {
  const random = seededRandom(SEED);
  const tier3 = Math.min(...Object.values(PRICES).map((p) => p[2]));
  let most = 0;
  let raced = 0;
  let far = 0;
  for (let tries = 0; raced < CARS && tries < 2000; tries++) {
    const car = randomCar(random);
    if (!checkCar(car).ok) continue;
    raced++;
    const results = [drive(car, botControls)];
    results.push(drive(car, () => ({ gas: true, brake: false, tilt: 0 })));
    for (const result of results) {
      const { total } = coinsFor(result);
      expect(total, JSON.stringify(car)).toBeLessThan(tier3);
      expect(total, JSON.stringify(car)).toBeLessThan(PRICES.motor[0]);
      most = Math.max(most, total);
    }
    if (results.some((r) => r.distance_m > 60)) far++;
  }
  console.log(`starter cars sweep: largest total of a run ${most} coins`);
  expect(raced).toBeGreaterThanOrEqual(50);
  expect(far, `${far} of ${raced} past 60 m`).toBeGreaterThanOrEqual(20);
});
