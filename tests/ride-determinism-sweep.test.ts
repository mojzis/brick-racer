/** C13, in a file of its own so that it runs beside `ride-sweep.test.ts`. */
import { describe, expect, it } from 'vitest';
import { TRACKS, type Track } from '../src/data/tracks';
import { botControls } from '../src/sim/bot';
import type { Blueprint } from '../src/sim/geometry';
import { createRace, type Race } from '../src/sim/race';
import { rideTrack } from '../src/sim/ride';
import { REF, UPGRADED } from './cars';

const TIMEOUT = { timeout: 60_000 };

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
