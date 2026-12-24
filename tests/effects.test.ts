import { describe, expect, it } from 'vitest';
import { PHYSICS } from '../src/data/physics';
import type { PartId } from '../src/data/parts';
import { MEADOW } from '../src/data/tracks';
import { createEffects, MAX_PARTICLES, type Effects, type Particle } from '../src/render/effects';
import { tonesOf } from '../src/render/palette';
import { findPart, type Blueprint } from '../src/sim/geometry';
import type { RaceView } from '../src/sim/race';
import { buildGround } from '../src/sim/terrain';
import { SHEDS, TUMBLES } from './breaking-cars';
import { REF, UPGRADED } from './cars';
import { GAS, IDLE, start } from './drive';

const DT = PHYSICS.step_s;
const DUST = { light: '#ffffff', shade: '#888888' };

/** Counts what starts: a particle is new while its age is 0. */
const fresh = (effects: Effects, kind: Particle['kind']) =>
  effects.particles.filter((p) => p.kind === kind && p.age_s === 0).length;

interface Seen {
  time_s: number;
  distance_m: number;
  dust: number;
  puffs: number;
  chips: number;
  dip_m: number;
}

/** Drives meadow with the gas held or not, one frame per step, until the run ends. */
function watch(blueprint: Blueprint, gas = true, calm = () => false, until_s = Infinity): Seen[] {
  const race = start(blueprint);
  const effects = createEffects(race.view(), buildGround(MEADOW), DUST, calm);
  const seen: Seen[] = [];
  while (!race.result && race.view().time_s < until_s) {
    effects.age(DT);
    race.step(gas ? GAS : IDLE);
    const view = race.view();
    effects.step(view, gas);
    seen.push({
      time_s: view.time_s,
      distance_m: view.distance_m,
      dust: fresh(effects, 'dust'),
      puffs: fresh(effects, 'puff'),
      chips: fresh(effects, 'chip'),
      dip_m: effects.dip_m,
    });
    expect(effects.particles.length).toBeLessThanOrEqual(MAX_PARTICLES);
  }
  return seen;
}

const sum = (seen: Seen[], what: 'dust' | 'puffs' | 'chips') => seen.reduce((n, s) => n + s[what], 0);

const FLAT = [{ x: -100, y: 0 }, { x: 1000, y: 0 }];
const R = (findPart('wheel-t1') as { radius_m: number }).radius_m;

interface Pose {
  x_m?: number;
  /** Of the wheel over the ground. */
  up_m?: number;
  angle_rad?: number;
  lost?: PartId[];
  battery?: number;
}

/** Seat, motor and `wheels` wheels, on flat ground; by hand, so that no sim is in the way. */
function pose({ x_m = 0, up_m = 0, angle_rad = 0, lost = [], battery = 1 }: Pose = {}, wheels = 1): RaceView {
  const part = (id: PartId, index: number, dx: number, y_m: number) => ({
    id, index, x_m: x_m + dx, y_m, angle_rad: id === 'wheel-t1' ? angle_rad : 0,
    attached: !lost.includes(id), burning: false,
  });
  return {
    parts: [
      part('seat', 0, 0, up_m + 1.5),
      part('motor-t1', 1, 0.5, up_m + 1.5),
      ...Array.from({ length: wheels }, (_, i) => part('wheel-t1', 2 + i, i, up_m + R)),
    ],
    angle_rad: 0, distance_m: x_m, speed_m_s: 0, battery, rocket: null, time_s: 0,
  };
}

/** Dust of one second at `speed` and `slip`, both m/s. */
function dustOf(speed: number, slip: number, more: Pose = {}, gas = true): number {
  const effects = createEffects(pose(), FLAT, DUST);
  let count = 0;
  for (let i = 1; i <= 60; i++) {
    effects.age(DT);
    const t = i * DT;
    effects.step(pose({ x_m: speed * t, angle_rad: (-(speed + slip) * t) / R, ...more }), gas);
    count += fresh(effects, 'dust');
  }
  return count;
}

/** In the air for `air_s`, coming down at a steady speed, and touches down. */
function fall(air_s: number, speed: number, more = {}): Effects {
  const steps = Math.round(air_s / DT);
  const height = speed * DT;
  const effects = createEffects(pose(), FLAT, DUST);
  effects.step(pose(), false);
  for (let i = steps; i > 0; i--) effects.step(pose({ up_m: 0.031 + (i - 1) * height, ...more }), false);
  effects.step(pose({ up_m: 0.031 - height, ...more }), false);
  return effects;
}

describe('effects: dust', () => {
  it('effects: the starter car makes dust under gas and none without', () => {
    expect(sum(watch(REF, true, undefined, 3), 'dust')).toBeGreaterThan(20);
    expect(sum(watch(REF, false, undefined, 3), 'dust')).toBe(0);
  });

  it('effects: a wheel that slips makes at least twice the dust', () => {
    const rolling = dustOf(5, 0);
    expect(rolling).toBeGreaterThanOrEqual(5);
    expect(dustOf(5, 0.9)).toBe(rolling);
    expect(dustOf(5, 1.1)).toBeGreaterThanOrEqual(2 * rolling);
    expect(dustOf(5, -3)).toBeGreaterThanOrEqual(2 * rolling);
    expect(dustOf(0, 5)).toBeGreaterThanOrEqual(2 * rolling);
  });

  it('effects: a rolling wheel makes a big and a small puff side by side, in two tones', () => {
    const effects = createEffects(pose(), FLAT, DUST);
    for (let i = 1; effects.particles.length === 0; i++) {
      effects.step(pose({ x_m: 5 * i * DT, angle_rad: (-5 * i * DT) / R }), true);
    }
    expect(effects.particles.length).toBe(2);
    const [big, small] = effects.particles as [Particle, Particle];
    expect(big.size_m).toBeGreaterThanOrEqual(0.18);
    expect(big.size_m).toBeLessThanOrEqual(0.28);
    expect(small.size_m).toBeCloseTo(0.7 * big.size_m);
    // 0.12 m, and up to 0.08 m of chance for each.
    expect(Math.abs(big.x_m - small.x_m)).toBeLessThan(0.29);
    for (const { colour, line } of [big, small]) expect([colour, line]).toEqual([DUST.light, DUST.shade]);
  });

  it('effects: no dust in the air, without gas, charge, motor or the wheel itself', () => {
    expect(dustOf(5, 3, { up_m: 0.1 })).toBe(0);
    expect(dustOf(5, 3, {}, false)).toBe(0);
    expect(dustOf(5, 3, { battery: 0 })).toBe(0);
    expect(dustOf(5, 3, { lost: ['motor-t1'] })).toBe(0);
    expect(dustOf(5, 3, { lost: ['wheel-t1'] })).toBe(0);
  });
});

describe('effects: chips', () => {
  it('effects: the first part SHEDS loses throws 3 to 6', () => {
    const first = watch(SHEDS, true, undefined, 6).find((s) => s.chips > 0)!;
    expect(first.time_s).toBeCloseTo(4.03, 1);
    expect(first.chips).toBeGreaterThanOrEqual(3);
    expect(first.chips).toBeLessThanOrEqual(6);
  });

  it('effects: the five parts TUMBLES loses at once throw 15 to 30', () => {
    const first = watch(TUMBLES, true, undefined, 4.2).find((s) => s.chips > 0)!;
    expect(first.time_s).toBeCloseTo(4.08, 1);
    expect(first.chips).toBeGreaterThanOrEqual(15);
    expect(first.chips).toBeLessThanOrEqual(30);
  });

  it('effects: chips have the colours of the part and stay on the ground', () => {
    const effects = createEffects(pose(), FLAT, DUST);
    effects.step(pose({ lost: ['motor-t1'] }), false);
    const { light, base, shade } = tonesOf(findPart('motor-t1')!);
    expect(effects.particles.length).toBeGreaterThanOrEqual(3);
    for (const chip of effects.particles) expect([light, base, shade]).toContain(chip.colour);
    // Lost already: no more of them.
    const before = effects.particles.length;
    effects.step(pose({ lost: ['motor-t1'] }), false);
    expect(effects.particles.length).toBe(before);
    for (let i = 0; i < 40; i++) {
      effects.age(DT);
      for (const { y_m } of effects.particles) expect(y_m).toBeGreaterThan(0);
    }
  });
});

describe('effects: landing', () => {
  it('effects: UPGRADED lands three times on meadow, REF and SHEDS never', () => {
    // Builds of Node drift apart after about 110 m (docs/papercuts/node-builds-differ.md).
    const landings = watch(UPGRADED).filter((s) => s.puffs > 0 && s.distance_m < 110);
    expect(landings.map((s) => Math.round(s.distance_m / 10) * 10)).toEqual([20, 40, 100]);
    expect(landings[0]!.distance_m).toBeGreaterThan(19);
    expect(landings[0]!.distance_m).toBeLessThan(23);
    for (const car of [REF, SHEDS]) {
      const seen = watch(car);
      expect(seen.length).toBeGreaterThan(600);
      expect(sum(seen, 'puffs')).toBe(0);
      expect(Math.max(...seen.map((s) => s.dip_m))).toBe(0);
    }
  });

  it('effects: it takes 0.25 s of air and a fall of 1.5 m/s', () => {
    expect(fresh(fall(0.3, 2), 'puff')).toBeGreaterThan(5);
    expect(fresh(fall(0.2, 2), 'puff')).toBe(0);
    expect(fresh(fall(0.3, 1.3), 'puff')).toBe(0);
    // Lost wheels don't land.
    expect(fresh(fall(0.3, 2, { lost: ['wheel-t1'] }), 'puff')).toBe(0);
  });

  it('effects: a landing throws dust to both sides, with the pace of the car', () => {
    /** The puffs' speeds along the ground, of a car that lands at `speed`. */
    const thrown = (speed: number) => {
      const effects = createEffects(pose(), FLAT, DUST);
      for (let i = 20; i >= 0; i--) {
        effects.step(pose({ x_m: speed * (20 - i) * DT, up_m: 0.001 + i * 2.5 * DT }), false);
      }
      return effects.particles.filter((p) => p.kind === 'puff').map((p) => p.vx - speed);
    };
    for (const speed of [0, 8]) {
      const sides = thrown(speed);
      expect(sides.filter((vx) => vx > 0).length).toBeGreaterThan(5);
      expect(sides.filter((vx) => vx < 0).length).toBeGreaterThan(5);
      for (const vx of sides) {
        expect(Math.abs(vx)).toBeGreaterThanOrEqual(1.499);
        expect(Math.abs(vx)).toBeLessThanOrEqual(4.501);
      }
    }
  });

  it('effects: after UPGRADED lands, dust shows on both sides of the wheel', () => {
    const race = start(UPGRADED);
    const effects = createEffects(race.view(), buildGround(MEADOW), DUST);
    const puffs = () => effects.particles.filter((p) => p.kind === 'puff');
    const step = () => {
      effects.age(DT);
      race.step(GAS);
      effects.step(race.view(), true);
    };
    while (puffs().length === 0) step();
    const front = () =>
      race.view().parts.filter((p) => p.id === 'wheel-t1').sort((a, b) => b.x_m - a.x_m)[0]!.x_m;
    for (let i = 0; i < 9; i++) {
      step();
      const at = front();
      // Clear of the wheel, which covers what lies behind it.
      expect(puffs().filter((p) => p.x_m > at + R).length).toBeGreaterThan(1);
      expect(puffs().filter((p) => p.x_m < at - R).length).toBeGreaterThan(1);
    }
  });

  it('effects: the dip starts and ends at 0, within 0.25 m and 250 ms', () => {
    for (const speed of [1.6, 4, 30]) {
      const effects = fall(0.5, speed);
      expect(effects.dip_m).toBe(0);
      const dips: number[] = [];
      for (let ms = 0; ms < 250; ms += 5) {
        effects.age(0.005);
        dips.push(effects.dip_m);
      }
      expect(Math.max(...dips)).toBeGreaterThan(0.1);
      expect(Math.max(...dips)).toBeLessThanOrEqual(0.25);
      expect(Math.min(...dips)).toBeGreaterThanOrEqual(0);
      expect(dips.at(-1)).toBe(0);
    }
  });

  it('effects: a landing during a dip does not add to it', () => {
    const effects = fall(0.5, 30);
    let most = 0;
    let last = 0;
    for (let i = 1; i < 30; i++) {
      // Frames of 10 ms with 0.3 s of sim in each: more landings than there can be.
      for (let n = 18; n >= 0; n--) effects.step(pose({ up_m: n * 0.5 }), false);
      const before = effects.dip_m;
      effects.age(0.01);
      most = Math.max(most, effects.dip_m);
      // Never from the middle of one dip into another.
      if (before > 0.01) last = Math.max(last, Math.abs(effects.dip_m - before));
    }
    expect(most).toBeLessThanOrEqual(0.25);
    expect(last).toBeLessThan(0.12);
  });
});

describe('effects: all particles', () => {
  it('effects: never more than 150, whatever happens at once', () => {
    const effects = createEffects(pose({}, 60), FLAT, DUST);
    let most = 0;
    for (let i = 1; i <= 300; i++) {
      const up_m = i % 40 < 20 ? (20 - (i % 40)) * 0.2 : 0;
      effects.step(pose({ up_m, x_m: i, angle_rad: i, lost: i % 7 === 0 ? ['wheel-t1', 'motor-t1'] : [] }, 60), true);
      if (i % 50 === 0) effects.celebrate(0, 4);
      most = Math.max(most, effects.particles.length);
      expect(effects.particles.length).toBeLessThanOrEqual(150);
      if (i % 6 === 0) effects.age(DT);
    }
    expect(most).toBe(150);
  });

  it('effects: they age by the time on screen and are gone within a second', () => {
    const effects = fall(0.5, 4);
    effects.celebrate(0, 4);
    const count = effects.particles.length;
    effects.age(0);
    expect(effects.particles.length).toBe(count);
    for (let i = 0; i < 60; i++) effects.age(DT);
    expect(effects.particles).toEqual([]);
  });

  it('effects: a long frame counts as six steps', () => {
    const [long, short] = [fall(0.5, 4), fall(0.5, 4)];
    long.age(60);
    short.age(6 * DT);
    expect(long.particles.length).toBeGreaterThan(5);
    expect(long.particles).toEqual(short.particles);
  });

  it('effects: confetti comes only from a finish', () => {
    const effects = createEffects(pose(), FLAT, DUST);
    effects.celebrate(200, 4);
    expect(fresh(effects, 'confetti')).toBeGreaterThan(30);
    const atFlag = effects.particles.filter((p) => Math.hypot(p.x_m - 200, p.y_m - 4) < 0.3);
    expect(atFlag.length).toBeGreaterThanOrEqual(50);
    for (const { x_m, y_m } of effects.particles) {
      expect(Math.abs(x_m - 200)).toBeLessThanOrEqual(3);
      expect(Math.abs(y_m - 4)).toBeLessThanOrEqual(1);
    }
    effects.clear();
    expect(effects.particles).toEqual([]);
    expect(effects.dip_m).toBe(0);
  });

  it('effects: some confetti falls past the car, none into the ground', () => {
    const effects = createEffects(pose(), FLAT, DUST);
    effects.celebrate(200, 4);
    expect(effects.particles.length).toBe(80);
    const low = new Set<Particle>();
    for (let i = 0; i < 60; i++) {
      effects.age(DT);
      for (const p of effects.particles) {
        expect(p.y_m).toBeGreaterThan(0);
        if (p.y_m < 1.5) low.add(p);
      }
    }
    expect(low.size).toBeGreaterThanOrEqual(8);
  });

  it('effects: the same run gives the same particles', () => {
    const run = () => {
      const race = start(TUMBLES);
      const effects = createEffects(race.view(), buildGround(MEADOW), DUST);
      for (let i = 0; i < 250; i++) {
        effects.age(DT);
        race.step(GAS);
        effects.step(race.view(), true);
      }
      return effects.particles;
    };
    expect(run().length).toBeGreaterThan(10);
    expect(run()).toEqual(run());
  });

  it('effects: nothing starts while calm, also when that changes on the way', () => {
    for (const seen of [watch(UPGRADED, true, () => true), watch(TUMBLES, true, () => true, 5)]) {
      expect(sum(seen, 'dust') + sum(seen, 'puffs') + sum(seen, 'chips')).toBe(0);
      expect(Math.max(...seen.map((s) => s.dip_m))).toBe(0);
    }
    let calm = false;
    const effects = createEffects(pose(), FLAT, DUST, () => calm);
    effects.celebrate(0, 4);
    const count = effects.particles.length;
    calm = true;
    effects.celebrate(0, 4);
    effects.step(pose({ x_m: 1, lost: ['motor-t1'] }), true);
    expect(effects.particles.length).toBe(count);
  });
});
