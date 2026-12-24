/** R5: what a hard hit knocks off, and what that does to the run. */
import { describe, expect, it } from 'vitest';
import { coinsFor } from '../src/game/coins';
import { PHYSICS } from '../src/data/physics';
import { botControls } from '../src/sim/bot';
import type { Blueprint } from '../src/sim/geometry';
import type { Race } from '../src/sim/race';
import { runEnd } from '../src/sim/run-end';
import { CRASHES, SHEDS, STRANDED, TUMBLES, WRECKS } from './breaking-cars';
import { LOW, REF, TALL, UPGRADED } from './cars';
import { add, asBrick, asKind, drive, finish, GAS, IDLE, lost, seeds, start, swap, track } from './drive';

function withThreshold<T>(impulse_ns: number, run: () => T): T {
  const tunables = PHYSICS as { breakImpulse_ns: number };
  const before = tunables.breakImpulse_ns;
  tunables.breakImpulse_ns = impulse_ns;
  try {
    return run();
  } finally {
    tunables.breakImpulse_ns = before;
  }
}

describe('knock off', () => {
  it('knock off: a hard hit takes the front brick and the car drives on', () => {
    const run = start(SHEDS);
    expect(lost(SHEDS, drive(run, GAS, 5))).toEqual(['brick-2x1@5,1']);
    expect(finish(run).distance_m).toBeGreaterThan(100);
  });

  const wreck = [
    'brick-2x1@1,1',
    'brick-2x1@3,1',
    'brick-2x1@5,1',
    'motor-small@1,2',
    'wheel-small@1,0',
  ];

  it('knock off: what hung only on a lost part falls with it', () => {
    const run = start(TUMBLES);
    expect(lost(TUMBLES, finish(run))).toEqual(wreck);
    expect(run.result).toMatchObject({ end: 'head' });

    const crash = start(CRASHES);
    expect(lost(CRASHES, finish(crash))).toEqual(
      [...wreck.slice(0, 3), 'battery-small@1,2', 'motor-small@3,2', 'wheel-small@1,0'].sort(),
    );
    expect(crash.result).toMatchObject({ end: 'head' });
  });

  it('knock off: without motor and battery the car rolls to a stop, broken', () => {
    const run = start(STRANDED);
    const view = finish(run);
    expect(lost(STRANDED, view)).toEqual(
      ['battery-small@8,2', 'brick-2x1@6,3', 'brick-2x1@7,1', 'motor-small@7,2'].sort(),
    );
    expect(run.result).toMatchObject({ end: 'broken' });
    expect(view.time_s).toBeLessThan(10);
  });

  it('knock off: nothing below the threshold', () => {
    withThreshold(1e9, () => {
      const run = start(SHEDS);
      expect(lost(SHEDS, finish(run))).toEqual([]);
    });
  });

  it('knock off: the reference cars keep every part on bump seeds 1 to 6', { timeout: 60_000 }, () => {
    for (const car of [REF, UPGRADED, TALL, LOW]) {
      for (const on of seeds) {
        const run = start(car, on);
        // LOW on seed 4 takes a hit right at the threshold at about 114 m: whether a part comes
        // off depends on the last bits of the engine's `Math.sin` (docs/papercuts).
        const until_m = car === LOW ? 100 : Infinity;
        while (!run.result && run.view().distance_m < until_m) run.step(botControls(run.view()));
        expect(lost(car, run.view())).toEqual([]);
      }
    }
  });

  it('knock off: the seat alone is left and the run still ends', () => {
    withThreshold(0, () => {
      const run = start(SHEDS);
      const view = finish(run);
      expect(view.parts.filter((p) => p.attached).map((p) => p.id)).toEqual(['seat']);
      expect(['head', 'broken']).toContain(run.result!.end);
      expect(view.time_s).toBeLessThan(30);
    });
  });

  /** The result and where every part ended up, whatever the order in the blueprint. */
  function outcome(blueprint: Blueprint, run: Race) {
    const { parts, ...view } = run.view();
    const sorted = parts
      .map(({ index, ...part }) => ({ ...part, cell: blueprint.parts[index] }))
      .sort((a, b) => a.x_m - b.x_m || a.y_m - b.y_m);
    return { result: run.result, view, parts: sorted };
  }

  it('knock off: C4 holds while parts break', () => {
    for (const car of [SHEDS, CRASHES]) {
      const alone = start(car);
      finish(alone);
      const reversed = { parts: [...car.parts].reverse() };
      const first = start(car);
      const other = start(reversed);
      while (!first.result) {
        first.step(GAS);
        other.step(GAS);
      }
      expect(lost(car, first.view()).length).toBeGreaterThan(0);
      expect(outcome(car, first)).toEqual(outcome(car, alone));
      expect(outcome(reversed, other)).toEqual(outcome(car, alone));
    }
  });
});

/** SHEDS with two bumpers for its front brick. */
const BUMPED: Blueprint = add(
  { parts: SHEDS.parts.filter((p) => !(p.x === 5 && p.y === 1)) },
  ['bumper-t1', 5, 1],
  ['bumper-t1', 6, 1],
);

it('bumper: a hit that takes a brick of the same mass leaves a bumper', () => {
  const run = start(BUMPED);
  const gone = lost(BUMPED, finish(run));
  expect(gone.filter((part) => part.startsWith('bumper'))).toEqual([]);
  asBrick('bumper-t1', () => {
    const control = start(BUMPED);
    expect(lost(BUMPED, finish(control))).toContain('bumper-t1@6,1');
  });
});

it('spring: a spring without a wheel is still knocked off by a hard hit', () => {
  // The bumper of BUMPED as a spring: same place and mass, no wheel on it.
  asKind('bumper-t1', 'spring', () => {
    expect(lost(BUMPED, finish(start(BUMPED)))).toContain('bumper-t1@6,1');
  });
});

/** REF with tier 2 or 3 drive parts, raised one row, on two springs. */
function raised(tier: 2 | 3, spring: 1 | 2 | 3): Blueprint {
  let car = swap(REF, 'wheel-small', `wheel-t${tier}`);
  car = swap(car, 'motor-small', `motor-t${tier}`);
  car = swap(car, 'battery-small', `battery-t${tier}`);
  const up = { parts: car.parts.map((p) => (p.y > 0 ? { ...p, y: p.y + 1 } : p)) };
  return add(up, [`spring-t${spring}`, 2, 1], [`spring-t${spring}`, 7, 1]);
}

describe('spring on fast cars', () => {
  const runs = (car: Blueprint) =>
    seeds.map((on) => {
      const run = start(car, on);
      while (!run.result) run.step(botControls(run.view()));
      return { end: run.result.end, lost: lost(car, run.view()) };
    });

  it('spring: the t3 car on t3 springs finishes every track whole', () => {
    expect(runs(raised(3, 3))).toEqual(seeds.map(() => ({ end: 'finish', lost: [] })));
  });

  it.each([1, 2, 3] as const)('spring: the t2 car on t%i springs keeps them', (spring) => {
    const done = runs(raised(2, spring));
    expect(done.filter((r) => r.end === 'finish').length).toBeGreaterThanOrEqual(5);
    // A spring only goes along with a brick it hangs on, never by its own hit.
    for (const { lost: gone } of done) {
      if (gone.some((p) => p.startsWith('spring'))) expect(gone.join()).toContain('brick');
    }
  });
});

it('rocket knocked off while burning is out in every view', () => {
  const car = add(STRANDED, ['rocket-t3', 9, 2]);
  const run = start(car);
  let gone = false;
  for (let i = 0; i < 400; i++) {
    run.step({ ...GAS, rocket: i % 40 < 25 });
    const { parts } = run.view();
    expect(parts.filter((p) => !p.attached && p.burning), `step ${i}`).toEqual([]);
    gone ||= parts.some((p) => p.id === 'rocket-t3' && !p.attached);
  }
  expect(gone).toBe(true);
});

describe('attached', () => {
  // Up to where SHEDS sheds its front brick, then a 3 m drop.
  const cliff = track([[14, 0], [16, 0.86], [18, 0], [45, 0], [45.02, -6], [300, -6]]);
  const atEdge = (run: Race) => {
    while (run.view().parts.every((p) => !p.attached || p.x_m < 45)) run.step(GAS);
  };

  it('attached: a lost part on the ground does not ground a car in the air', () => {
    const tilted = () => {
      const run = start(SHEDS, cliff);
      atEdge(run);
      const view = drive(run, { ...IDLE, tilt: 1 }, 0.8);
      expect(lost(SHEDS, view).length).toBeGreaterThan(0);
      // The lost brick rests on the upper ground.
      expect(view.parts.some((p) => !p.attached && p.y_m < 0.5 && p.y_m > 0)).toBe(true);
      return view.angle_rad;
    };
    const tunables = PHYSICS as { airTiltTorque_nm: number };
    const before = tunables.airTiltTorque_nm;
    const air = tilted();
    tunables.airTiltTorque_nm = PHYSICS.tiltTorque_nm;
    try {
      expect(air).toBeGreaterThan(tilted() + 0.05);
    } finally {
      tunables.airTiltTorque_nm = before;
    }

    const run = start(SHEDS, cliff);
    atEdge(run);
    drive(run, GAS, 2);
    run.quit();
    expect(run.result!.airtime_s).toBeGreaterThan(0.4);
  });

  it('attached: a lost battery takes its charge along, and it never comes back', () => {
    const twin = add(STRANDED, ['battery-small', 2, 2]);
    const run = start(twin);
    let previous = 1;
    let drop = 0;
    while (run.view().time_s < 6) {
      run.step(GAS);
      const { battery } = run.view();
      expect(battery).toBeLessThanOrEqual(previous);
      drop = Math.max(drop, previous - battery);
      previous = battery;
    }
    expect(lost(twin, run.view())).toContain('battery-small@8,2');
    // Half of what was left, in one step; the other battery stays.
    expect(drop).toBeGreaterThan(0.35);
    expect(run.view().battery).toBeGreaterThan(0.1);
    expect(lost(twin, run.view())).not.toContain('battery-small@2,2');
  });
});

describe('crash burst', () => {
  it('crash burst: lost parts keep moving while the run stays as it ended', () => {
    const run = start(TUMBLES);
    const before = finish(run);
    const { result } = run;
    for (let i = 0; i < 30; i++) run.coast();
    const after = run.view();
    const moved = after.parts.map((p, i) => {
      const from = before.parts[i]!;
      return p.attached ? 0 : Math.hypot(p.x_m - from.x_m, p.y_m - from.y_m);
    });
    expect(Math.max(...moved)).toBeGreaterThan(0.5);
    expect(run.result).toEqual(result);
    const { distance_m, time_s, battery, rocket } = before;
    expect(after).toMatchObject({ distance_m, time_s, battery, rocket });
  });

  it('crash burst: coast does nothing during a run or after another end', () => {
    const still = (run: Race) => {
      const view = run.view();
      run.coast();
      expect(run.view()).toEqual(view);
    };
    const running = start(REF);
    drive(running, GAS, 2);
    still(running);
    const finished = start(REF, track([[100, 0]], 10));
    finish(finished);
    expect(finished.result).toMatchObject({ end: 'finish' });
    still(finished);
    const broken = start(STRANDED);
    finish(broken);
    expect(broken.result).toMatchObject({ end: 'broken' });
    still(broken);
  });
});

it('broken: ranks after head and finish, and stands in for battery', () => {
  const stopped = { headOnGround: false, atFinish: false, stopped: true, atRunCap: true };
  expect(runEnd({ ...stopped, broken: true })).toBe('broken');
  expect(runEnd({ ...stopped, broken: true, headOnGround: true })).toBe('head');
  expect(runEnd({ ...stopped, broken: true, atFinish: true })).toBe('finish');
  expect(runEnd({ ...stopped, broken: true, stopped: false })).toBe('timeout');
  expect(runEnd({ ...stopped, broken: false })).toBe('battery');
});

it('a wreck with tilt held does not tumble on to the cap', () => {
  for (const wreck of WRECKS) {
    for (const tilt of [1, -1, 0] as const) {
      const run = start(wreck);
      finish(run, { ...GAS, tilt, rocket: true });
      expect(run.result!.end, `tilt ${tilt}`).not.toBe('timeout');
      if (tilt === 1) expect(coinsFor(run.result!).total).toBeLessThan(250);
    }
  }
});
