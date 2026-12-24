/** R11: the place against the computer cars, and what it pays. */
import { describe, expect, it } from 'vitest';
import { COMPUTER_CARS } from '../src/data/computer-cars';
import { MEADOW, TRACKS } from '../src/data/tracks';
import { coinsFor } from '../src/game/coins';
import { decided, placeOf } from '../src/game/place';
import { applyResult, newProgress } from '../src/game/progress';
import { botControls, runBot } from '../src/sim/bot';
import { createRace, type SimResult } from '../src/sim/race';
import { rideTrack } from '../src/sim/ride';
import { createComputerCars } from '../src/ui/computer-cars';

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

/** A computer car's whole run: its end, and its distance after every step. */
function fullRun(blueprint: Parameters<typeof createRace>[0]['blueprint'], trackAt: number) {
  const race = createRace({ blueprint, track: TRACKS[trackAt]! });
  const trail: number[] = [];
  while (!race.result) {
    race.step(botControls(race.view()));
    trail.push(race.view().distance_m);
  }
  return { result: race.result, trail };
}

describe('place rule, decided early', () => {
  it('place rule: an equal distance or an earlier time decides nothing yet', () => {
    expect(decided(short(100), { distance_m: 100, time_s: 9 })).toBe(false);
    expect(decided(short(100), { distance_m: 100.001, time_s: 9 })).toBe(true);
    expect(decided(done(20), { distance_m: 199, time_s: 19.9 })).toBe(false);
    expect(decided(done(20), { distance_m: 150, time_s: 20 })).toBe(true);
  });

  it.each(TRACKS.map((track, at) => [track.id, at] as const))(
    'place rule: on %s the early place is the place against the full runs, ties included',
    (id, at) => {
      const full = COMPUTER_CARS[id]!.map((blueprint) => fullRun(blueprint, at));
      const ends = full.map((run) => run.result);
      const [slow] = full;
      // In rising order of work: the cars are kept and only ever run on.
      const players = [
        short(0),
        // A distance the slow car is at for a step, and then passes.
        short(slow!.trail[Math.floor(slow!.trail.length / 3)]!),
        short(TRACKS[at]!.length_m / 2),
        ...ends.flatMap(({ time_s }) => [done(time_s! - 1), done(time_s!), done(time_s! + 1)]),
        short(TRACKS[at]!.length_m - 0.01),
      ];
      const cars = createComputerCars(TRACKS[at]!);
      for (const player of players) {
        const early = placeOf(player, cars.outcomes(player));
        expect(early, JSON.stringify(player)).toBe(placeOf(player, ends));
      }
    },
  );
});

describe('R11 R13 place on a ride', () => {
  it('R11 R13 two rides on one track are each ranked by their own runs', () => {
    // The fast car takes about 17.6 s on one and 18.5 s on the other.
    const player = done(18);
    const places = [18, 22, 18].map((seed) => {
      const ride = rideTrack(MEADOW, seed);
      const cars = createComputerCars(ride);
      for (let frame = 0; frame < 20; frame++) cars.think();
      const place = placeOf(player, cars.outcomes(player));
      const full = COMPUTER_CARS.meadow!.map((blueprint) => runBot(blueprint, ride));
      expect(place, `seed ${seed}`).toBe(placeOf(player, full));
      return place;
    });
    expect(places).toEqual([2, 1, 2]);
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
