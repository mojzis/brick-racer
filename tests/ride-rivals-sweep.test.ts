/** R11 on R13's rides, in a file of its own so that it runs beside `ride-sweep.test.ts`. */
import { describe, expect, it } from 'vitest';
import { COMPUTER_CARS } from '../src/data/computer-cars';
import { TRACKS } from '../src/data/tracks';
import { runBot } from '../src/sim/bot';
import { ridesOn } from './drive';

const TIMEOUT = { timeout: 60_000 };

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
