/** R12: a car that rolls back far down a slope ends its run, whatever is held. */
import { describe, expect, it } from 'vitest';
import { PHYSICS } from '../src/data/physics';
import { CLIFFS } from '../src/data/tracks';
import { seatOf } from '../src/render/race-view';
import { createRace, type Controls, type Race } from '../src/sim/race';
import { runEnd } from '../src/sim/run-end';
import { REF, UPGRADED } from './cars';
import { drive, finish, GAS, IDLE, ridesOn, track, upgradedWith } from './drive';

const hill = track([[8, 0], [68, 24], [260, 24]]);

/** Up the hill for some seconds, then as told; how far behind its farthest point the seat got. */
function upAndBack(race: Race, seconds: number, then: Controls) {
  drive(race, GAS, seconds);
  const at = () => seatOf(race.view()).x_m;
  let farthest_m = at();
  let back_m = 0;
  while (!race.result) {
    race.step(then);
    farthest_m = Math.max(farthest_m, at());
    back_m = farthest_m - at();
  }
  return back_m;
}

/** `run` with another distance to roll back before the run ends. */
function withRollBack<T>(metres: number, run: () => T): T {
  const physics = PHYSICS as { rollBack_m: number };
  const before = physics.rollBack_m;
  physics.rollBack_m = metres;
  try {
    return run();
  } finally {
    physics.rollBack_m = before;
  }
}

describe('R12 stuck on the big climb of the cliffs', () => {
  /** The canyon's reference build: its motor is too weak here. */
  const runs = () =>
    ridesOn(CLIFFS).slice(0, 3).map((ride) => {
      const race = createRace({ blueprint: upgradedWith('wheel-t2', 'motor-t1', 'battery-t2'), track: ride });
      const { battery, time_s } = finish(race, GAS);
      return { ...race.result!, battery, ended_s: time_s };
    });

  it('R12 the run ends with slope soon after the car has rolled back', () => {
    for (const run of runs()) {
      expect(run).toMatchObject({ end: 'slope', finished: false });
      expect(run.distance_m).toBeGreaterThan(195);
      expect(run.distance_m).toBeLessThan(212);
      expect(run.ended_s).toBeLessThan(35);
      expect(run.battery).toBeGreaterThan(0);
    }
  });

  it('R12 can fail: without that end the car rolls to and fro until its battery is empty', () => {
    for (const run of withRollBack(Infinity, runs)) {
      expect(run.end).toBe('battery');
      expect(run.ended_s).toBeGreaterThan(45);
    }
  });
});

describe('R12 rolled back', () => {
  it('R12 a car that rolls back 20 m ends with slope at once, with charge left', () => {
    const race = createRace({ blueprint: REF, track: hill });
    const back_m = upAndBack(race, 10, IDLE);
    expect(race.result).toMatchObject({ end: 'slope', finished: false, time_s: null });
    expect(race.view().battery).toBeGreaterThan(0.3);
    expect(back_m).toBeGreaterThan(20);
    // Not a step later than it has to be.
    expect(back_m).toBeLessThan(20.5);
  });

  it('R12 less than that is a run-up: the car goes on', () => {
    const race = createRace({ blueprint: UPGRADED, track: track([[20, 0], [260, 48]]) });
    const at = () => seatOf(race.view()).x_m;
    drive(race, GAS, 6);
    let farthest_m = at();
    while (!race.result && farthest_m - at() < 10) {
      race.step(IDLE);
      farthest_m = Math.max(farthest_m, at());
    }
    drive(race, GAS, 6);
    expect(race.result).toBeNull();
    expect(at()).toBeGreaterThan(farthest_m);
  });

  it('R12 coasting moves nothing after it', () => {
    const race = createRace({ blueprint: REF, track: hill });
    upAndBack(race, 10, IDLE);
    const view = race.view();
    for (let i = 0; i < 60; i++) race.coast();
    expect(race.view()).toEqual(view);
  });

  it('R12 in one step head, fall, finish and a stop come before it, and it before the run cap', () => {
    const all = {
      headOnGround: true, fallen: true, atFinish: true, stopped: true, rolledBack: true, atRunCap: true,
    };
    expect(runEnd(all)).toBe('head');
    const upright = { ...all, headOnGround: false };
    expect(runEnd(upright)).toBe('fall');
    expect(runEnd({ ...upright, fallen: false })).toBe('finish');
    const driving = { ...upright, fallen: false, atFinish: false };
    expect(runEnd(driving)).toBe('battery');
    expect(runEnd({ ...driving, stopped: false })).toBe('slope');
    expect(runEnd({ ...driving, stopped: false, rolledBack: false })).toBe('timeout');
  });

  it('R12 the reason is what kept the car from driving, if anything did', () => {
    const back = { headOnGround: false, atFinish: false, stopped: false, rolledBack: true, atRunCap: false };
    expect(runEnd(back)).toBe('slope');
    expect(runEnd({ ...back, empty: true })).toBe('battery');
    expect(runEnd({ ...back, broken: true })).toBe('broken');
    expect(runEnd({ ...back, broken: true, empty: true })).toBe('broken');
    // Neither ends a run by itself.
    expect(runEnd({ ...back, rolledBack: false, broken: true, empty: true })).toBeNull();
  });

  it('R12 an empty car that rolls back ends with battery, still rolling', () => {
    const race = createRace({ blueprint: REF, track: track([[8, 0], [260, 100.8]]) });
    // The brake holds it on the slope until the charge is gone.
    while (race.view().battery > 0 && !race.result) race.step({ ...GAS, brake: seatOf(race.view()).x_m > 30 });
    expect(race.result).toBeNull();
    upAndBack(race, 0, IDLE);
    expect(race.result).toMatchObject({ end: 'battery' });
    expect(race.view().speed_m_s).toBeGreaterThan(PHYSICS.rest.speed_m_s);
  });
});
