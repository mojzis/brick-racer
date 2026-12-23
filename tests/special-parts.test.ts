/** R3 and R7: every shop part does its job, and each tier does it better. */
import { describe, expect, it } from 'vitest';
import { PHYSICS } from '../src/data/physics';
import { PARTS, type PartId } from '../src/data/parts';
import { MEADOW } from '../src/data/tracks';
import { botControls, runBot } from '../src/sim/bot';
import { World } from 'planck';
import { assembleCar } from '../src/sim/assembly';
import type { Blueprint } from '../src/sim/geometry';
import type { Controls, Race, RaceView } from '../src/sim/race';
import { REF, TALL, UPGRADED } from './cars';
import { add, asBrick, drive, finish, GAS, IDLE, seeds, start, swap, track } from './drive';

const TIERS = [1, 2, 3] as const;
const flat = track([[900, 0]], 800);
const ROCKET: Controls = { ...IDLE, rocket: true };

/** Every step is strictly in the given direction. */
function expectRising(values: number[], by = 0) {
  values.slice(1).forEach((v, i) => expect(v, String(values)).toBeGreaterThan(values[i]! + by));
}

describe('tiers', () => {
  const motors: PartId[] = ['motor-small', 'motor-t1', 'motor-t2', 'motor-t3'];

  it('tiers: each motor covers more ground in 5 s and drains faster', () => {
    const views = motors.map((id) => drive(start(swap(REF, 'motor-small', id), flat), GAS, 5));
    expectRising(views.map((v) => v.distance_m), 1);
    expectRising(views.map((v) => -v.battery));
  });

  const wheels: PartId[] = ['wheel-t1', 'wheel-t2', 'wheel-t3'];

  it('tiers: each wheel is faster over track 1', () => {
    const times = wheels.map((id) => runBot(swap(UPGRADED, 'wheel-t1', id), MEADOW).time_s!);
    expectRising(times.map((t) => -t));
  });

  it('tiers: a bigger wheel never climbs less, and t3 climbs more than t1', () => {
    const highest = (id: PartId) => {
      const car = swap(REF, 'wheel-small', id);
      let best = 0;
      for (let h = 0.2; h < 0.8; h += 0.05) {
        const step = track([[10, 0], [10.02, h], [100, h]], 20);
        if (runBot(car, step).finished) best = h;
      }
      return best;
    };
    const [t1, t2, t3] = wheels.map(highest) as [number, number, number];
    expect(t2).toBeGreaterThanOrEqual(t1);
    expect(t3).toBeGreaterThanOrEqual(t2);
    expect(t3).toBeGreaterThan(t1);
  });

  it('tiers: each battery drives longer, in proportion to its capacity', () => {
    const batteries: PartId[] = ['battery-small', 'battery-t1', 'battery-t2', 'battery-t3'];
    const per_j = batteries.map((id) => {
      const run = start(swap(REF, 'battery-small', id), flat);
      while (run.view().battery > 0) run.step(GAS);
      const part = PARTS[id];
      return run.view().time_s / (part.kind === 'battery' ? part.capacity_j : 1);
    });
    for (const share of per_j) expect(share / per_j[0]!).toBeCloseTo(1, 1);
  });

  it('tiers: the ladder of wheels, motor and battery finishes, each faster', { timeout: 30_000 }, () => {
    for (const on of seeds.slice(0, 3)) {
      const times = TIERS.map((t) => {
        let car = swap(REF, 'wheel-small', `wheel-t${t}`);
        car = swap(car, 'motor-small', `motor-t${t}`);
        car = swap(car, 'battery-small', `battery-t${t}`);
        const result = runBot(car, on);
        expect(result.end).toBe('finish');
        return result.time_s!;
      });
      expectRising(times.map((t) => -t));
    }
  });
});

describe('spring', () => {
  const sprung = (tier: 1 | 2 | 3): Blueprint => ({
    parts: (
      [
        ['wheel-small', 2, 0], [`spring-t${tier}`, 2, 1],
        ['wheel-small', 7, 0], [`spring-t${tier}`, 7, 1],
        ['brick-2x1', 2, 2], ['brick-2x1', 4, 2], ['brick-2x1', 6, 2],
        ['motor-small', 3, 3], ['battery-small', 7, 3], ['seat', 5, 3],
      ] as const
    ).map(([id, x, y]) => ({ id, x, y })),
  });
  const washboard = track(
    [
      [6, 0],
      ...Array.from({ length: 60 }, (_, i): [number, number] => [7 + i * 0.8, i % 2 ? 0 : 0.14]),
      [200, 0],
    ],
    100,
  );
  const seatY = (view: RaceView) => view.parts.find((p) => p.id === 'seat')!.y_m;

  /** How far the seat settles below where rigid wheels would hold it. */
  function sag_m(car: Blueprint): number {
    const run = start(car, flat);
    const rigid = seatY(run.view()) - PHYSICS.spawnClearance_m;
    return rigid - seatY(drive(run, IDLE, 3));
  }

  /** RMS of the seat's vertical acceleration while driving over the washboard. */
  function shake(car: Blueprint): number {
    const run = start(car, washboard);
    drive(run, IDLE, 1);
    const heights: number[] = [];
    while (run.view().distance_m < 35 && !run.result) {
      run.step(GAS);
      heights.push(seatY(run.view()));
    }
    const squares = heights
      .slice(2)
      .map((y, i) => ((y - 2 * heights[i + 1]! + heights[i]!) / PHYSICS.step_s ** 2) ** 2);
    return Math.sqrt(squares.reduce((a, b) => a + b, 0) / squares.length);
  }

  it('spring: each tier shakes the driver less than the one below and than plain blocks', () => {
    const shakes = TIERS.map((t) => shake(sprung(t)));
    expectRising(shakes.map((s) => -s));
    for (const t of TIERS) {
      const plain = asBrick(`spring-t${t}`, () => shake(sprung(t)));
      expect(shakes[t - 1]).toBeLessThan(plain);
    }
  });

  it('spring: the sag grows with the tier and stays under 0.35 m', () => {
    const sags = TIERS.map((t) => sag_m(sprung(t)));
    expectRising(sags);
    expect(sags[2]).toBeLessThan(0.35);
  });

  it('spring: only the wheel that hangs on it gets the soft suspension', () => {
    const car = add(REF, ['spring-t3', 8, 1], ['wheel-small', 8, 0]);
    const { axles } = assembleCar(new World(), car);
    const hz = axles.map((a) => [a.on.part.id, a.joint.getSpringFrequencyHz()]);
    expect(hz).toContainEqual(['spring-t3', 3.7]);
    expect(hz.filter(([, f]) => f === PHYSICS.suspension.frequency_hz)).toHaveLength(2);
  });

  const hzOf = (...parts: [PartId, number, number][]) => {
    const car = add({ parts: [] }, ['wheel-small', 2, 0], ...parts);
    return assembleCar(new World(), car).axles[0]!.joint.getSpringFrequencyHz();
  };

  it('spring: beside a wheel it works on the left and on the right', () => {
    const rest: [PartId, number, number][] = [
      ['brick-2x1', 0, 1], ['brick-2x1', 3, 1], ['seat', 0, 2], ['motor-small', 1, 2],
      ['brick-2x1', 2, 2], ['battery-small', 2, 3],
    ];
    expect(hzOf(['spring-t3', 1, 0], ['brick-2x1', 3, 0], ...rest)).toBe(3.7);
    expect(hzOf(['spring-t3', 3, 0], ['brick-2x1', 0, 0], ...rest)).toBe(3.7);
  });

  it('spring: beside a wheel it does nothing under a part above the wheel', () => {
    const hz = hzOf(
      ['spring-t3', 1, 0], ['brick-2x1', 1, 1], ['seat', 3, 1], ['motor-small', 1, 2],
      ['battery-small', 2, 2],
    );
    expect(hz).toBe(PHYSICS.suspension.frequency_hz);
  });
});

it('wing: more damping keeps the top-heavy car up on more tracks', { timeout: 30_000 }, () => {
  const upright = (tier: 1 | 2 | 3) => {
    const car = add(TALL, [`wing-t${tier}`, 6, 1]);
    return seeds.filter((on) => runBot(car, on).distance_m > 50).length;
  };
  // The same mass in the same cell, without the damping.
  const dead = asBrick('wing-t1', () => upright(1));
  const [t1, t2, t3] = TIERS.map(upright) as [number, number, number];
  expect(dead).toBeLessThanOrEqual(1);
  expect(t1).toBeGreaterThanOrEqual(dead);
  expect(t2).toBeGreaterThanOrEqual(t1);
  expect(t3).toBeGreaterThanOrEqual(Math.max(t2, 5));
});

describe('rocket', () => {
  const rocketed = (tier: 1 | 2 | 3) => add(REF, [`rocket-t${tier}`, 8, 1]);

  const speedAfter = (car: Blueprint, controls: Controls, seconds: number) => {
    const run = start(car, flat);
    drive(run, IDLE, 0.5);
    return drive(run, controls, seconds).speed_m_s;
  };

  it('rocket: each tier gains more speed, and two push harder than one', () => {
    expectRising(TIERS.map((t) => speedAfter(rocketed(t), ROCKET, 3)), 0.5);
    const two = add(rocketed(1), ['rocket-t1', 1, 1]);
    expect(speedAfter(two, ROCKET, 1)).toBeGreaterThan(speedAfter(rocketed(1), ROCKET, 1) + 0.5);
  });

  it('rocket: burns for the time in the table, then pushes no more', () => {
    for (const t of TIERS) {
      const part = PARTS[`rocket-t${t}`];
      const burn_s = part.kind === 'rocket' ? part.burn_s : 0;
      const run = start(rocketed(t), flat);
      let steps = 0;
      do {
        run.step(ROCKET);
        steps++;
      } while (run.view().rocket!.fuel > 0);
      expect(steps).toBeCloseTo(burn_s / PHYSICS.step_s, 0);
      expect(run.view().rocket).toEqual({ fuel: 0, burning: true });
      run.step(ROCKET);
      expect(run.view().rocket).toEqual({ fuel: 0, burning: false });
      const spent = run.view().speed_m_s;
      expect(drive(run, ROCKET, 1).speed_m_s).toBeLessThanOrEqual(spent + 0.05);
    }
  });

  it('rocket: no push and no fuel burnt without the control', () => {
    const view = drive(start(rocketed(3), flat), IDLE, 2);
    expect(view.distance_m).toBeLessThan(0.1);
    expect(view.rocket).toEqual({ fuel: 1, burning: false });
    expect(drive(start(REF, flat), ROCKET, 1)).toMatchObject({ distance_m: 0, rocket: null });
  });

  it('rocket: several share one gauge', () => {
    const run = start(add(rocketed(1), ['rocket-t3', 1, 1]), flat);
    const view = drive(run, ROCKET, 2.5);
    // t1 is empty after 2 s, t3 has 0.5 s of 5 s together.
    expect(view.rocket!.fuel).toBeCloseTo(0.5 / 5, 5);
  });

  it('rocket: in the air the push follows the heading', () => {
    const drop = { ...flat, points: [[-3, -30], [900, -30]] as const };
    const pushed = (controls: Controls) => {
      const run: Race = start(rocketed(3), drop);
      const before = drive(run, { ...IDLE, tilt: 1 }, 0.8);
      const after = drive(run, controls, 0.3);
      const seat = (v: RaceView) => v.parts.find((p) => p.id === 'seat')!;
      return { x: seat(after).x_m - seat(before).x_m, y: seat(after).y_m - seat(before).y_m, before, after };
    };
    const on = pushed(ROCKET);
    const off = pushed(IDLE);
    const heading = (on.before.angle_rad + on.after.angle_rad) / 2;
    expect(heading).toBeGreaterThan(0.2);
    expect(Math.atan2(on.y - off.y, on.x - off.x)).toBeCloseTo(heading, 0);
    expect(on.x - off.x).toBeGreaterThan(0.1);
    expect(on.y - off.y).toBeGreaterThan(0.05);
  });

  it('rocket: still pushes on an empty battery, and unburnt fuel keeps no run alive', () => {
    const run = start(rocketed(1), flat);
    while (run.view().battery > 0) run.step(GAS);
    const speed = run.view().speed_m_s;
    expect(drive(run, { ...GAS, rocket: true }, 1).speed_m_s).toBeGreaterThan(speed);
    finish(run, GAS);
    expect(run.result).toMatchObject({ end: 'battery' });
    expect(run.view().rocket!.fuel).toBeCloseTo(0.5, 5);
  });

  it('rocket: the bot never fires it', () => {
    expect(botControls(start(rocketed(1), flat).view()).rocket).toBeUndefined();
  });
});
