/** R11 on R13's rides. One file per track, so that they run side by side. */
import { describe, expect, it } from 'vitest';
import { COMPUTER_CARS } from '../src/data/computer-cars';
import type { Track } from '../src/data/tracks';
import { runBot } from '../src/sim/bot';
import { ridesOn } from './drive';

export function sweepRivals(
  track: Track,
  title = `R11 R13 slow, middle and fast finish 20 of 20 rides of the ${track.id} track, 3 s apart`,
  /** Checked before the rides. */
  first = () => {},
): void {
  describe('R11 R13 computer cars', () => {
    it(title, { timeout: 60_000 }, () => {
      first();
      const rides = ridesOn(track);
      expect(rides).toHaveLength(20);
      for (const ride of rides) {
        const runs = COMPUTER_CARS[track.id]!.map((blueprint) => runBot(blueprint, ride));
        const seed = `seed ${ride.bumps.seed}`;
        expect(runs.map((run) => run.finished), seed).toEqual([true, true, true]);
        const [slow, middle, fast] = runs.map((run) => run.time_s!);
        expect(slow! - middle!, seed).toBeGreaterThanOrEqual(3);
        expect(middle! - fast!, seed).toBeGreaterThanOrEqual(3);
      }
    });
  });
}
