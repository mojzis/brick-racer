/** R14: big cars on the 24 x 12 grid: every run ends, and none stalls the game. */
import { describe, expect, it } from 'vitest';
import { MEADOW, TRACKS } from '../src/data/tracks';
import { botControls } from '../src/sim/bot';
import { checkCar } from '../src/sim/check-car';
import { createRace } from '../src/sim/race';
import { seededRandom } from '../src/sim/random';
import { blockCar, randomBigCar, sizeOf } from './big-cars';
import { GAS, start } from './drive';

const BIG = 18;

describe('R14 big cars', () => {
  it('R14 every random big car ends its run normally', { timeout: 60_000 }, () => {
    const random = seededRandom(1);
    let big = 0;
    let wide = 0;
    let high = 0;
    for (let tries = 0; big < BIG && tries < 200; tries++) {
      const blueprint = randomBigCar(random);
      const { w, h } = sizeOf(blueprint);
      if (!checkCar(blueprint).ok || (w <= 12 && h <= 8)) continue;
      const track = TRACKS[big % TRACKS.length]!;
      big++;
      if (w > 12) wide++;
      if (h > 8) high++;
      for (const byBot of [true, false]) {
        const note = `${track.id}, ${byBot ? 'bot' : 'gas'}, ${JSON.stringify(blueprint)}`;
        const race = createRace({ blueprint, track });
        for (let step = 1; !race.result; step++) {
          race.step(byBot ? botControls(race.view()) : GAS);
          if (step % 30 !== 0 && !race.result) continue;
          const view = race.view();
          const values = view.parts.flatMap((p) => [p.x_m, p.y_m, p.angle_rad]);
          values.push(view.distance_m, view.speed_m_s, view.battery);
          if (!values.every(Number.isFinite)) expect.fail(note);
        }
        expect(race.result.end, note).not.toBe('timeout');
      }
    }
    expect(big).toBe(BIG);
    expect(wide).toBeGreaterThanOrEqual(5);
    expect(high).toBeGreaterThanOrEqual(5);
  });

  it('R14 a car that fills the grid runs to an end', { timeout: 60_000 }, () => {
    const blueprint = blockCar(24, 12, 22, 10);
    expect(sizeOf(blueprint)).toEqual({ w: 24, h: 12 });
    const race = start(blueprint, MEADOW);
    let steps = 0;
    let worst_ms = 0;
    const startedAt = performance.now();
    for (; !race.result; steps++) {
      const from = performance.now();
      race.step(GAS);
      worst_ms = Math.max(worst_ms, performance.now() - from);
    }
    const mean_ms = (performance.now() - startedAt) / steps;
    // Reported, not asserted: other tests run beside it.
    console.log(
      `big cars: ${blueprint.parts.length} parts, ${race.result.end} at ${race.result.distance_m.toFixed(1)} m, ` +
        `${mean_ms.toFixed(2)} ms per step, worst ${worst_ms.toFixed(1)}`,
    );
    expect(race.result.end).not.toBe('timeout');
    expect(steps).toBeGreaterThan(100);
  });
});
