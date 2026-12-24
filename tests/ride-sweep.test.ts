/** R13: whoever finishes a track finishes every ride on it, and nobody else (bot driver). */
import { describe, expect, it } from 'vitest';
import { COMPUTER_CARS } from '../src/data/computer-cars';
import { PRICES } from '../src/data/economy';
import type { PartId } from '../src/data/parts';
import { MEADOW, TRACKS, type Track } from '../src/data/tracks';
import { coinsFor } from '../src/game/coins';
import { botControls, runBot } from '../src/sim/bot';
import type { Blueprint } from '../src/sim/geometry';
import { createRace, type Race, type SimResult } from '../src/sim/race';
import { rideTrack } from '../src/sim/ride';
import { REF, UPGRADED } from './cars';
import { swap } from './drive';

const [, HILLS, JUNKYARD] = TRACKS as [Track, Track, Track];
const TIMEOUT = { timeout: 60_000 };

/** 20 rides on a track. */
const ridesOn = (track: Track) =>
  Array.from({ length: 20 }, (_, i) => rideTrack(track, i + 1));

/** `UPGRADED` with other wheels, motor and battery. */
function car(wheel: PartId, motor: PartId, battery: PartId): Blueprint {
  const rolling = swap(swap(UPGRADED, 'wheel-t1', wheel), 'motor-t1', motor);
  return swap(rolling, 'battery-small', battery);
}

/** The seeds of the rides a car finishes. */
const finished = (blueprint: Blueprint, rides: Track[]) =>
  rides.filter((ride) => runBot(blueprint, ride).finished).map((ride) => ride.bumps.seed);
const ALL = ridesOn(MEADOW).map((ride) => ride.bumps.seed);

describe('C12 R13 starter car on 20 meadow rides', () => {
  const runs = ridesOn(MEADOW).map((ride) => () => runBot(REF, ride));
  let results: SimResult[] | undefined;
  const ends = () => (results ??= runs.map((run) => run()));

  it('C12 R13 it finishes none and gets at least 30 % on each', TIMEOUT, () => {
    expect(ends()).toHaveLength(20);
    for (const { finished: done, distance_m, end } of ends()) {
      expect(done).toBe(false);
      expect(end).not.toBe('timeout');
      expect(distance_m).toBeGreaterThanOrEqual(60);
    }
  });

  it('C12 R13 the tier-1 upgrade finishes the same rides', TIMEOUT, () => {
    expect(finished(UPGRADED, ridesOn(MEADOW))).toEqual(ALL);
  });

  it('C6 R13 three runs on any of them buy the tier-1 motor and wheels', TIMEOUT, () => {
    const cheapest = (tier: 0 | 2) => Math.min(...Object.values(PRICES).map((p) => p[tier]));
    for (const result of ends()) {
      const coins = coinsFor(result).total;
      expect(coins).toBeGreaterThanOrEqual(cheapest(0));
      expect(coins).toBeLessThan(cheapest(2));
      expect(3 * coins).toBeGreaterThanOrEqual(PRICES.motor[0] + 2 * PRICES.wheel[0]);
    }
  });
});

describe('R13 reference builds', () => {
  it.each([
    ['hills', HILLS, car('wheel-t1', 'motor-t1', 'battery-t1')],
    ['junkyard', JUNKYARD, car('wheel-t1', 'motor-t1', 'battery-t2')],
    ['junkyard', JUNKYARD, car('wheel-t2', 'motor-t2', 'battery-t1')],
  ])('R13 a reference build of the %s finishes 20 of 20 rides', TIMEOUT, (_, track, build) => {
    expect(finished(build, ridesOn(track))).toEqual(ALL);
  });

  it.each([
    ['hills', HILLS, car('wheel-t1', 'motor-t1', 'battery-small')],
    ['junkyard', JUNKYARD, car('wheel-t1', 'motor-t1', 'battery-t1')],
  ])('R13 one battery too small finishes no ride of the %s', TIMEOUT, (_, track, build) => {
    expect(finished(build, ridesOn(track))).toEqual([]);
  });
});

describe('C13 R13 determinism on every track', () => {
  const advance = (race: Race) => race.step(botControls(race.view()));
  /** Of a race and of another one stepped in between, if there is one. */
  function outcome(blueprint: Blueprint, ride: Track, between?: Race) {
    const race = createRace({ blueprint, track: ride });
    while (!race.result) {
      advance(race);
      if (between && !between.result) advance(between);
    }
    return { result: race.result, view: race.view() };
  }

  it.each(TRACKS)('C13 R13 two runs of one ride are equal on the $id track', TIMEOUT, (track) => {
    for (const blueprint of [REF, UPGRADED]) {
      const ends = [1, 2, 3].map((seed) => {
        const other = createRace({ blueprint: UPGRADED, track: rideTrack(track, seed + 100) });
        const end = outcome(blueprint, rideTrack(track, seed));
        expect(outcome(blueprint, rideTrack(track, seed), other)).toEqual(end);
        return JSON.stringify(end.view.parts);
      });
      // Another seed ends elsewhere.
      expect(new Set(ends).size).toBe(3);
    }
  });
});

describe('R11 R13 computer cars', () => {
  it.each(TRACKS)(
    'R11 R13 slow, middle and fast finish 20 of 20 rides of the $id track, 3 s apart',
    TIMEOUT,
    (track) => {
      for (const ride of ridesOn(track)) {
        const runs = COMPUTER_CARS[track.id]!.map((blueprint) => runBot(blueprint, ride));
        const seed = `seed ${ride.bumps.seed}`;
        expect(runs.map((run) => run.finished), seed).toEqual([true, true, true]);
        const [slow, middle, fast] = runs.map((run) => run.time_s!);
        expect(slow! - middle!, seed).toBeGreaterThanOrEqual(3);
        expect(middle! - fast!, seed).toBeGreaterThanOrEqual(3);
      }
    },
  );
});
