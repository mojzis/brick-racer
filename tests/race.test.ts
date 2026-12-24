import { describe, expect, it } from 'vitest';
import type { Track } from '../src/data/tracks';
import { PHYSICS } from '../src/data/physics';
import { MEADOW } from '../src/data/tracks';
import { coinsFor } from '../src/game/coins';
import { botControls, runBot } from '../src/sim/bot';
import type { Blueprint } from '../src/sim/geometry';
import { createRace, type Controls, type Race, type RaceView } from '../src/sim/race';
import { isStalled, runEnd, startStall, stepStall } from '../src/sim/run-end';
import { LOW_SEAT, REF, ROCKERS, TALL, UPGRADED } from './cars';

/** A test track without bumps, with a wall 3 m behind the spawn point. */
function track(points: [number, number][], length_m = 250): Track {
  const bumps = { seed: 1, height_m: 0, spacing_m: 5, from_m: 0, to_m: 0 };
  return { id: 'test', points: [[-3, 0], ...points], wall_height_m: 8, length_m, bumps, features: [] };
}

const flat = track([[300, 0]]);
const step03 = track([[10, 0], [10.02, 0.3], [100, 0.3]], 20);
const ditch = track([[10, 0], [11, -0.7], [14, -0.7], [16, 0], [100, 0]], 30);
const hill = track([[8, 0], [30, 8], [31, 8]]);

const GAS: Controls = { gas: true, brake: false, tilt: 0 };
const IDLE: Controls = { gas: false, brake: false, tilt: 0 };

function drive(race: Race, controls: Controls, seconds: number): RaceView {
  for (let i = 0; i < Math.round(seconds * 60); i++) race.step(controls);
  return race.view();
}

/** Holds the controls to the end of the run. */
function finish(race: Race, controls: Controls): RaceView {
  while (!race.result) race.step(controls);
  return race.view();
}

const race = (blueprint: Blueprint = REF, on: Track = flat) =>
  createRace({ blueprint, track: on });

const swap = (from: string, to: 'motor-t1' | 'wheel-t1'): Blueprint => ({
  parts: REF.parts.map((p) => (p.id === from ? { ...p, id: to } : p)),
});
const ballast: Blueprint = {
  parts: [
    ...REF.parts,
    ...[2, 6].flatMap((x) => [3, 4, 5, 6].map((y) => ({ id: 'brick-2x1' as const, x, y }))),
  ],
};
const strong = swap('motor-small', 'motor-t1');

describe('parts matter', () => {
  it('parts matter: a heavier car is slower', () => {
    const light = drive(race(), GAS, 5).distance_m;
    expect(drive(race(ballast), GAS, 5).distance_m).toBeLessThan(light - 1);
  });

  it('parts matter: a stronger motor is faster', () => {
    const weak = drive(race(), GAS, 5).distance_m;
    expect(drive(race(strong), GAS, 5).distance_m).toBeGreaterThan(weak + 1);
  });

  it('parts matter: a stronger motor empties the battery sooner', () => {
    const weak = race();
    const hungry = race(strong);
    expect(drive(hungry, GAS, 10).battery).toBeLessThan(drive(weak, GAS, 10).battery);
  });

  it('parts matter: a bigger wheel climbs a step the small one cannot', () => {
    expect(runBot(REF, step03)).toMatchObject({ finished: false, end: 'battery' });
    expect(runBot(swap('wheel-small', 'wheel-t1'), step03)).toMatchObject({ finished: true });
  });
});

describe('run end', () => {
  it('run end: finish, with a time', () => {
    const result = runBot(REF, track([[100, 0]], 20));
    expect(result).toMatchObject({ end: 'finish', finished: true, distance_m: 20 });
    expect(result.time_s).toBeGreaterThan(1);
    expect(result.time_s).toBeLessThan(15);
  });

  it('run end: drives through a ditch with a floor', () => {
    expect(runBot(REF, ditch)).toMatchObject({ end: 'finish' });
  });

  it('run end: head on the ground', () => {
    const bumpy = track([[14, 0], [16, 0.86], [18, 0], [100, 0]]);
    expect(runBot(TALL, bumpy)).toMatchObject({ end: 'head', finished: false, time_s: null });
  });

  it('run end: the start wall is not the ground for the head', () => {
    // Up the hill, then back down into the wall, upright.
    // Farther up it would roll back 20 m and end with `slope` on the way.
    for (const seconds of [1.5, 2, 2.5, 3]) {
      const run = race(LOW_SEAT, hill);
      drive(run, GAS, seconds);
      let left_m = Infinity;
      while (!run.result) {
        run.step(IDLE);
        left_m = Math.min(left_m, ...run.view().parts.map((p) => p.x_m));
      }
      expect(run.result).toMatchObject({ end: 'battery' });
      // Its rear, 0.25 m behind the middle of the last part, got to the wall at -3 m.
      expect(left_m).toBeLessThan(-2.65);
    }
  });

  it('run end: battery, once empty and at rest', () => {
    const run = race();
    const view = finish(run, GAS);
    expect(run.result).toMatchObject({ end: 'battery', finished: false, time_s: null });
    expect(view.battery).toBe(0);
    expect(view.speed_m_s).toBeLessThan(0.2);
  });

  it('run end: battery, for cars that rock on an empty battery', () => {
    for (const car of ROCKERS) expect(runBot(car, MEADOW)).toMatchObject({ end: 'battery' });
    const idle = race(ROCKERS[0], track([[300, 0]]));
    finish(idle, IDLE);
    expect(idle.result).toMatchObject({ end: 'battery' });
  });

  it('run end: no progress, for an empty car that stays near one spot', () => {
    // Rocks 0.2 m either side at 1 m/s and more: never slow enough to count as at rest.
    const rock = (stuck: boolean) => {
      let stall = startStall(0);
      let seconds = 0;
      while (!isStalled(stall) && seconds < 20) {
        seconds += 0.1;
        stall = stepStall(stall, { x_m: 0.2 * Math.sin(seconds * 8), stuck, dt_s: 0.1 });
      }
      return seconds;
    };
    expect(rock(true)).toBeCloseTo(5, 0);
    expect(rock(false)).toBeCloseTo(20, 0);
  });

  it('run end: no progress resets once the car gets further than 0.5 m', () => {
    let stall = startStall(0);
    // 0.6 m every 4 s is slow, but it is progress.
    for (let i = 1; i <= 10; i++) {
      stall = stepStall(stall, { x_m: 0.6 * i, stuck: true, dt_s: 4 });
      expect(isStalled(stall)).toBe(false);
    }
  });

  it('run end: an empty car that is still rolling is not ended', () => {
    // Downhill, steep enough to beat the drag.
    const run = race(REF, track([[10, 0], [2010, -400]], 1900));
    while (run.view().battery > 0) run.step(GAS);
    const emptied = run.view();
    // Well past the no-progress time, and still on the move.
    const view = drive(run, GAS, 7);
    expect(view.speed_m_s).toBeGreaterThan(0.5);
    expect(view.distance_m).toBeGreaterThan(emptied.distance_m + 5);
    expect(run.result).toBeNull();
  });

  it('run end: with no input at all, through the idle drain', () => {
    const run = race();
    finish(run, IDLE);
    // 2600 J at 10 W, plus the second at rest.
    expect(run.result).toMatchObject({ end: 'battery', distance_m: expect.closeTo(0, 1) });
    expect(run.view().time_s).toBeGreaterThan(260);
    expect(run.view().time_s).toBeLessThan(263);
  });

  it('run end: timeout guards a run that would outlast the cap', () => {
    // Two batteries idle for 520 s.
    const run = race({ parts: [...REF.parts, { id: 'battery-small', x: 8, y: 1 }] });
    finish(run, IDLE);
    expect(run.result).toMatchObject({ end: 'timeout' });
    expect(run.view().time_s).toBeCloseTo(400, 1);
  });

  it('run end: tie rules', () => {
    const all = { headOnGround: true, atFinish: true, stopped: true, atRunCap: true };
    expect(runEnd(all)).toBe('head');
    expect(runEnd({ ...all, headOnGround: false })).toBe('finish');
    expect(runEnd({ ...all, headOnGround: false, atFinish: false })).toBe('battery');
    const capped = { headOnGround: false, atFinish: false, stopped: false, atRunCap: true };
    expect(runEnd(capped)).toBe('timeout');
    expect(runEnd({ ...capped, atRunCap: false })).toBeNull();
  });

  it('run end: a step after the end changes nothing', () => {
    const run = race(REF, track([[100, 0]], 10));
    const view = finish(run, GAS);
    const result = run.result;
    expect(drive(run, { gas: true, brake: false, tilt: 1 }, 2)).toEqual(view);
    expect(run.result).toEqual(result);
  });
});

describe('controls', () => {
  it('has no result while running', () => {
    const run = race();
    drive(run, GAS, 1);
    expect(run.result).toBeNull();
  });

  it('lets brake win over gas, without reversing', () => {
    const view = drive(race(), { gas: true, brake: true, tilt: 0 }, 3);
    expect(Math.abs(view.distance_m)).toBeLessThan(0.1);
    expect(view.speed_m_s).toBeLessThan(0.1);
    // Only the idle drain.
    expect(view.battery).toBeCloseTo(1 - 30 / 2600, 3);
  });

  it('stops a moving car with the brake', () => {
    const run = race();
    drive(run, GAS, 4);
    expect(drive(run, { gas: false, brake: true, tilt: 0 }, 4).speed_m_s).toBeLessThan(0.1);
  });

  // The ground is 5 m below the spawn point, so the car is in the air for a second.
  const drop = { ...flat, points: [[-3, -5], [300, -5]] as const };

  it('tilts the nose up with 1 and down with -1', () => {
    const lean = (tilt: -1 | 0 | 1) => drive(race(REF, drop), { ...IDLE, tilt }, 0.8).angle_rad;
    expect(lean(0)).toBeCloseTo(0, 3);
    expect(lean(1)).toBeGreaterThan(0.05);
    expect(lean(-1)).toBeLessThan(-0.05);
  });

  it('gives no drive on an empty battery', () => {
    const run = race();
    while (run.view().battery > 0) run.step(GAS);
    const speed = run.view().speed_m_s;
    expect(speed).toBeGreaterThan(3);
    expect(drive(run, GAS, 2).speed_m_s).toBeLessThan(speed - 1);
  });

  it('still tilts on an empty battery', () => {
    // A long runway, then a 5 m drop that the empty car rolls over.
    const emptyAt = (() => {
      const run = race();
      while (run.view().battery > 0) run.step(GAS);
      return Math.max(...run.view().parts.map((p) => p.x_m));
    })();
    const edge = emptyAt + 3;
    const cliff = track([[edge, 0], [edge + 0.02, -5], [300, -5]]);
    const lean = (tilt: 0 | 1) => {
      const run = race(REF, cliff);
      while (run.view().battery > 0) run.step(GAS);
      return drive(run, { ...GAS, tilt }, 1.5).angle_rad;
    };
    expect(lean(1)).toBeGreaterThan(lean(0) + 0.05);
  });

  it('keeps the distance when the car rolls back, and the wall stops it', () => {
    const run = race(REF, hill);
    let best = 0;
    let leftmost = Infinity;
    for (let i = 0; i < 1500; i++) {
      run.step(i < 180 ? GAS : IDLE);
      const view = run.view();
      expect(view.distance_m).toBeGreaterThanOrEqual(best);
      best = view.distance_m;
      leftmost = Math.min(leftmost, ...view.parts.map((p) => p.x_m));
    }
    expect(best).toBeGreaterThan(5);
    // It rolled back past the spawn point, and no further than the wall.
    expect(leftmost).toBeLessThan(0);
    expect(leftmost).toBeGreaterThan(-3);
  });

  it('shows every part with its place in the blueprint', () => {
    const view = race().view();
    expect(view.parts.map((p) => p.index).sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    for (const part of view.parts) expect(part.id).toBe(REF.parts[part.index]!.id);
    expect(view).toMatchObject({ distance_m: 0, speed_m_s: 0, battery: 1, time_s: 0 });
  });

  it('refuses an invalid car', () => {
    expect(() => race({ parts: [] })).toThrow('missing seat, wheel, motor, battery');
  });

  it('has a bot that gives full gas and tilts towards level', () => {
    const view = race().view();
    const at = (angle_rad: number) => botControls({ ...view, angle_rad });
    expect(at(0.05)).toEqual({ gas: true, brake: false, tilt: 0 });
    expect(at(0.5).tilt).toBe(-1);
    expect(at(-0.5).tilt).toBe(1);
    // A full turn on, the car is level again.
    expect(at(2 * Math.PI).tilt).toBe(0);
  });
});

/** Runs with another air torque, to compare against. */
function withAirTorque<T>(torque_nm: number, run: () => T): T {
  const tunables = PHYSICS as { airTiltTorque_nm: number };
  const before = tunables.airTiltTorque_nm;
  tunables.airTiltTorque_nm = torque_nm;
  try {
    return run();
  } finally {
    tunables.airTiltTorque_nm = before;
  }
}

describe('air tilt', () => {
  const drop = { ...flat, points: [[-3, -5], [300, -5]] as const };
  const turned = () => drive(race(REF, drop), { ...IDLE, tilt: 1 }, 0.8).angle_rad;

  it('air tilt turns a falling car at least 3 times as far as the ground torque', () => {
    const weak = withAirTorque(PHYSICS.tiltTorque_nm, turned);
    expect(weak).toBeGreaterThan(0.05);
    expect(turned()).toBeGreaterThan(3 * weak);
  });

  it('air tilt changes nothing on flat ground', () => {
    const tilted = () => {
      const run = race();
      drive(run, IDLE, 1);
      return ([1, -1] as const).map((tilt) => drive(run, { ...GAS, tilt }, 2));
    };
    expect(tilted()).toEqual(withAirTorque(PHYSICS.tiltTorque_nm, tilted));
  });
});

describe('quit', () => {
  it('quit ends a running race with what was counted so far', () => {
    const run = race();
    const view = drive(run, GAS, 3);
    run.quit();
    expect(run.result).toEqual({
      distance_m: view.distance_m,
      time_s: null,
      finished: false,
      airtime_s: 0,
      flips: 0,
      end: 'quit',
    });
    expect(drive(run, GAS, 1)).toEqual(view);
  });

  it('quit does not count the airborne stretch in progress', () => {
    const cliff = track([[10, 0], [10.02, -5], [300, -5]]);
    const run = race(REF, cliff);
    // Past the edge and still falling.
    while (run.view().parts.every((p) => p.y_m > -1)) run.step(GAS);
    run.quit();
    expect(run.result).toMatchObject({ end: 'quit', airtime_s: 0 });
  });

  it('quit after an end changes nothing', () => {
    const run = race(REF, track([[100, 0]], 10));
    finish(run, GAS);
    const result = run.result;
    run.quit();
    expect(run.result).toEqual(result);
  });

  it('quit before the first step gives nothing', () => {
    const run = race();
    run.quit();
    expect(run.result).toMatchObject({ distance_m: 0, airtime_s: 0, end: 'quit' });
  });
});

it('quit never pays more than driving on to the end', () => {
  const full = createRace({ blueprint: UPGRADED, track: MEADOW });
  while (!full.result) full.step(botControls(full.view()));
  const best = coinsFor(full.result).total;

  // Quit at every 2 s of the same run.
  let samples = 0;
  for (let at = 0; at < full.view().time_s * 60; at += 120, samples++) {
    const run = createRace({ blueprint: UPGRADED, track: MEADOW });
    for (let i = 0; i < at; i++) run.step(botControls(run.view()));
    run.quit();
    expect(coinsFor(run.result!).total, `step ${at}`).toBeLessThanOrEqual(best);
  }
  expect(samples).toBeGreaterThanOrEqual(8);
});
