/** R12: a car that rolls back far down a slope ends its run, whatever is held. */
import { describe, expect, it } from 'vitest';
import { PHYSICS } from '../src/data/physics';
import { CLIFFS } from '../src/data/tracks';
import { seatOf } from '../src/render/race-view';
import { createRace, type Controls, type Race } from '../src/sim/race';
import { runEnd } from '../src/sim/run-end';
import { REF, UPGRADED } from './cars';
import { rideTrack } from '../src/sim/ride';
import { add, drive, finish, GAS, IDLE, ridesOn, track, upgradedWith } from './drive';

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

describe('R12 a rocket lit while the car rolls back', () => {
  const car = add(upgradedWith('wheel-t2', 'motor-t1', 'battery-t3'), ['rocket-t3', 4, 2]);

  /** Gas held on the cliffs, rocket off, until the seat is 19 m behind its farthest point. */
  function rolling() {
    const race = createRace({ blueprint: car, track: rideTrack(CLIFFS, 1) });
    const at = () => seatOf(race.view()).x_m;
    let farthest_m = at();
    const step = (rocket: boolean) => {
      const before_m = at();
      race.step({ ...GAS, rocket });
      farthest_m = Math.max(farthest_m, at());
      return at() > before_m;
    };
    const back = () => farthest_m - at();
    while (!race.result && back() < 19) step(false);
    expect(race.result).toBeNull();
    return { race, step, back };
  }

  it('R12 held: the run goes on past the place where the car had turned back', () => {
    const { race, step, back } = rolling();
    let most_m = 0;
    while (!race.result && race.view().distance_m < 230) {
      step(true);
      most_m = Math.max(most_m, back());
    }
    // It did cross the line at which a car without a rocket ends its run.
    expect(most_m).toBeGreaterThan(20);
    expect(race.view().distance_m).toBeGreaterThanOrEqual(230);
  });

  it('R12 released once the car climbs again, still over 20 m behind: the run goes on', () => {
    const { race, step, back } = rolling();
    while (!race.result && !step(true));
    expect(race.result).toBeNull();
    expect(back()).toBeGreaterThan(20);
    // Fast enough to be on its way up, and still behind the line.
    for (let i = 0; i < 6; i++) step(true);
    expect(back()).toBeGreaterThan(20);
    for (let i = 0; i < 6; i++) step(false);
    expect(race.view().rocket).toMatchObject({ burning: false });
    expect(race.result).toBeNull();
  });

  it('R12 released while the car still rolls back over 20 m behind: it ends with slope at once', () => {
    const { race, step, back } = rolling();
    while (!race.result && back() < 20.1) step(true);
    expect(race.result).toBeNull();
    expect(step(false)).toBe(false);
    expect(race.result).toMatchObject({ end: 'slope', finished: false });
  });

  it('R12 released with too little speed: it ends with slope as soon as the car rolls back again', () => {
    const { race, step, back } = rolling();
    while (!race.result && !step(true));
    let climbed = 0;
    let climbing = true;
    while (!race.result) {
      climbing = step(false);
      if (climbing) climbed++;
    }
    expect(climbed).toBeGreaterThan(0);
    expect(climbing).toBe(false);
    expect(back()).toBeGreaterThan(20);
    expect(race.result).toMatchObject({ end: 'slope', finished: false });
    // One step after the turn, not later.
    expect(race.view().speed_m_s).toBeLessThan(0.5);
  });
});
