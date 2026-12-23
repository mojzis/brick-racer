/** R11: the place against the computer cars, and what it pays. */
import { describe, expect, it } from 'vitest';
import { coinsFor } from '../src/game/coins';
import { placeOf } from '../src/game/place';
import { applyResult, newProgress } from '../src/game/progress';
import type { SimResult } from '../src/sim/race';

const done = (time_s: number) => ({ finished: true, time_s, distance_m: 200 });
const short = (distance_m: number) => ({ finished: false, time_s: null, distance_m });

describe('place rule', () => {
  const rivals = [done(18), done(27), done(38)];

  it.each([
    [15, 1],
    [20, 2],
    [30, 3],
    [50, 4],
  ])('place rule: finished in %f s is place %i', (time_s, place) => {
    expect(placeOf(done(time_s), rivals)).toBe(place);
  });

  it('place rule: finished beats farther', () => {
    expect(placeOf(done(99), [short(300), short(250), short(10)])).toBe(1);
    expect(placeOf(short(199.9), rivals)).toBe(4);
  });

  it('place rule: unfinished cars rank by distance', () => {
    expect(placeOf(short(120), [short(150), short(100), short(130)])).toBe(3);
  });

  it('place rule: a tie in time goes to the player', () => {
    expect(placeOf(done(27), rivals)).toBe(2);
  });

  it('place rule: a tie in distance goes to the player', () => {
    expect(placeOf(short(100), [short(100), short(100), short(101)])).toBe(2);
  });

  it('place rule: quit at 0 m is 4th', () => {
    expect(placeOf(short(0), rivals)).toBe(4);
  });

  it('place rule: a crash at 100 m is behind a slower car that got farther', () => {
    // At the moment of the crash the rival may have been at 60 m; its run ends at 150 m.
    expect(placeOf(short(100), [short(150), short(20), short(30)])).toBe(2);
  });
});

describe('place bonus', () => {
  const run: SimResult = {
    distance_m: 200,
    time_s: 20,
    finished: true,
    airtime_s: 2,
    flips: 1,
    end: 'finish',
  };

  it.each([
    [1, 100],
    [2, 60],
    [3, 30],
    [4, 0],
    [null, 0],
  ])('place bonus: place %s pays %i', (place, bonus) => {
    const split = coinsFor(run, place);
    expect(split.place).toBe(bonus);
    expect(split.total).toBe(split.distance + split.air + split.flips + split.finish + bonus);
    expect(split.total).toBe(370 + bonus);
  });

  it('place bonus: it is credited with the run', () => {
    const applied = applyResult(newProgress(), 'meadow', run, 2);
    expect(applied.run).toMatchObject({ place: 2, coins: 430 });
    expect(applied.progress.coins).toBe(430);
  });
});
