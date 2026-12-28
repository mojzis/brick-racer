/** Birds: where they fly, what they do to a car, and that they stay out of everything else. */
import { describe, expect, it } from 'vitest';
import { PHYSICS } from '../src/data/physics';
import { MEADOW, TRACKS, type Bird, type Track } from '../src/data/tracks';
import { interpolate } from '../src/render/race-view';
import { createEffects } from '../src/render/effects';
import { lookOf } from '../src/render/track-look';
import type { BirdView } from '../src/sim/birds';
import { runBot } from '../src/sim/bot';
import { rideTrack } from '../src/sim/ride';
import { buildGround, groundAt } from '../src/sim/terrain';
import { REF } from './cars';
import { add, drive, GAS, IDLE, lost, start, track } from './drive';

const flat = track([[900, 0]], 800);
const flying = (bird: Partial<Bird>, on: Track = flat): Track => ({
  ...on,
  birds: [{ x_m: 30, range_m: 5, low_m: 2, high_m: 5, period_s: 6, ...bird }],
});
/** A car on the spot, with the bird's low swoop right through a part on top of it. */
const over = (low_m: number) => flying({ x_m: 0.5, range_m: 6, low_m, high_m: 6 });
const birdOf = (view: { birds?: readonly BirdView[] }) => view.birds![0]!;

describe('bird tracks', () => {
  const WITH = TRACKS.filter((on) => on.birds);

  it('birds: only the last three tracks have some, in rising x, clear of the start and the finish', () => {
    expect(WITH.map(({ id }) => id)).toEqual(['beach', 'volcano', 'islands']);
    expect(start(REF, MEADOW).view()).not.toHaveProperty('birds');
    for (const { id, birds, length_m } of WITH) {
      expect(birds!.length, id).toBeGreaterThanOrEqual(6);
      birds!.forEach((bird, i) => {
        expect(bird.x_m - bird.range_m, id).toBeGreaterThan(i ? birds![i - 1]!.x_m : 30);
        expect(bird.x_m + bird.range_m, id).toBeLessThan(length_m);
      });
    }
  });

  it.each(WITH)('birds: on the $id track they keep to their piece and height', (on) => {
    const ride = rideTrack(on, 3);
    const land = ride.points.map(([x, y]) => ({ x, y }));
    const race = start(REF, ride);
    const low = on.birds!.map(() => Infinity);
    const high = on.birds!.map(() => 0);
    for (let i = 0; i < 8 * 60; i++) {
      race.step(IDLE);
      race.view().birds!.forEach((bird, k) => {
        const { x_m, range_m, low_m, high_m } = on.birds![k]!;
        const up = bird.y_m - groundAt(land, bird.x_m);
        expect(Math.abs(bird.x_m - x_m)).toBeLessThanOrEqual(range_m + 1e-9);
        expect(up).toBeGreaterThanOrEqual(low_m - 1e-9);
        expect(up).toBeLessThanOrEqual(high_m + 1e-9);
        low[k] = Math.min(low[k]!, up - low_m);
        high[k] = Math.max(high[k]!, up - high_m + 1);
      });
    }
    // They use all of it.
    expect(Math.max(...low)).toBeLessThan(0.1);
    expect(Math.min(...high)).toBeGreaterThan(0.9);
  });

  it('birds: another ride has them elsewhere, the same ride at the same place', () => {
    const at = (seed: number) => drive(start(REF, rideTrack(WITH[0]!, seed)), IDLE, 1).birds;
    expect(at(1)).toEqual(at(1));
    expect(at(1)).not.toEqual(at(2));
  });
});

describe('a bird that meets a car', () => {
  /** Until the bird is scared, or 7 s. */
  function meet(car: typeof REF, on: Track) {
    const race = start(car, on);
    let view = race.view();
    for (let i = 0; i < 420 && !birdOf(view).scared; i++) {
      race.step(IDLE);
      view = race.view();
    }
    return { race, view };
  }

  it('birds: one that flies over the car does nothing', () => {
    const { race, view } = meet(REF, over(3));
    expect(birdOf(view).scared).toBe(false);
    const { birds, ...rest } = view;
    expect(birds).toHaveLength(1);
    const { view: plain } = { view: drive(start(REF, flat), IDLE, 7) };
    expect(rest).toEqual(plain);
    expect(race.result).toBeNull();
  });

  it('birds: a low one shoves the car once, then flies up and away', () => {
    const { race, view } = meet(REF, over(1.6));
    expect(birdOf(view).scared).toBe(true);
    expect(view.speed_m_s).toBeGreaterThan(0.3);
    const later = drive(race, IDLE, 1);
    expect(birdOf(later).y_m).toBeCloseTo(birdOf(view).y_m + PHYSICS.bird.away_m_s.y, 5);
    expect(birdOf(later).scared).toBe(true);
    // Slower than the breaking rule asks for: nothing is lost.
    expect(lost(REF, later)).toEqual([]);
  });

  /** Drives at 9 m/s or more into a bird that hovers at a height, and gives the lost parts. */
  function crash(car: typeof REF, height_m: number): { lost: string[]; scared: boolean; end: string | undefined } {
    const on = flying({ x_m: 40, range_m: 0, low_m: height_m, high_m: height_m });
    const race = start(car, on);
    for (let i = 0; i < 1200 && !race.result && !birdOf(race.view()).scared; i++) race.step(GAS);
    const view = drive(race, GAS, 0.1);
    return { lost: lost(car, view), scared: birdOf(view).scared, end: race.result?.end };
  }

  it('birds: a fast car loses the brick, wing or rocket that is hit', () => {
    const top = [['wing-t1', 7, 3], ['rocket-t1', 7, 3]] as const;
    for (const [id, x, y] of top) {
      const car = add({ parts: REF.parts.map((p) => (p.id === 'motor-small' ? { ...p, id: 'motor-t3' } : p)) }, [id, x, y]);
      expect(crash(car, 1.75), id).toEqual({ lost: [`${id}@${x},${y}`], scared: true, end: undefined });
    }
  });

  it('birds: motor, battery, seat and bumper stay on, so a bird alone never leaves a car broken', () => {
    const fast = { parts: REF.parts.map((p) => (p.id === 'motor-small' ? { ...p, id: 'motor-t3' as const } : p)) };
    // The battery is the first thing in the way at this height, then the driver, then a bumper.
    expect(crash(fast, 1.4)).toMatchObject({ lost: [], scared: true });
    expect(crash(fast, 2.1)).toMatchObject({ lost: [], scared: true });
    expect(crash(add(fast, ['bumper-t1', 7, 3]), 1.75)).toMatchObject({ lost: [], scared: true });
  });

  it('birds: they are no ground and no landing', () => {
    const view = meet(REF, over(1.6)).view;
    expect(birdOf(view).scared).toBe(true);
    const result = runBot(REF, { ...over(1.6), length_m: 40 });
    expect(result).toMatchObject({ finished: true, airtime_s: 0, flips: 0 });
  });
});

describe('birds on the screen', () => {
  it('birds: they are drawn between two views, like the parts', () => {
    const race = start(REF, flying({}));
    const before = race.view();
    const after = drive(race, IDLE, 0.1);
    const middle = birdOf(interpolate(before, after, 0.5));
    expect(middle.x_m).toBeCloseTo((birdOf(before).x_m + birdOf(after).x_m) / 2);
    expect(middle.y_m).toBeCloseTo((birdOf(before).y_m + birdOf(after).y_m) / 2);
  });

  it.each([[false, 10], [true, 0]])('birds: a hit ruffles feathers once, none when calm is %s', (calm, count) => {
    const on = over(1.6);
    const race = start(REF, on);
    const effects = createEffects(race.view(), buildGround(on), lookOf('beach').dust, () => calm);
    for (let i = 0; i < 420; i++) {
      race.step(IDLE);
      effects.step(race.view(), false);
    }
    expect(birdOf(race.view()).scared).toBe(true);
    expect(effects.particles.filter((p) => p.kind === 'confetti')).toHaveLength(count);
  });
});
