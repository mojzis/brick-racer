/** The place of a run against the computer cars (R11). */
import type { SimResult } from '../sim/race';

type Outcome = Pick<SimResult, 'distance_m' | 'time_s' | 'finished'>;

/** Finished beats unfinished; then the shorter time or the longer distance. A tie is no win. */
function beats(rival: Outcome, player: Outcome): boolean {
  if (rival.finished !== player.finished) return rival.finished;
  if (rival.finished) return rival.time_s! < player.time_s!;
  return rival.distance_m > player.distance_m;
}

/** 1 = first. `rivals` are the ends of the computer cars' runs, however long they take. */
export const placeOf = (player: Outcome, rivals: readonly Outcome[]): number =>
  1 + rivals.filter((rival) => beats(rival, player)).length;
