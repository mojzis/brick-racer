/** The place of a run against the computer cars (R11). */
import type { SimResult } from '../sim/race';

export type Outcome = Pick<SimResult, 'distance_m' | 'time_s' | 'finished'>;

/** Finished beats unfinished; then the shorter time or the longer distance. A tie is no win. */
function beats(rival: Outcome, player: Outcome): boolean {
  if (rival.finished !== player.finished) return rival.finished;
  if (rival.finished) return rival.time_s! < player.time_s!;
  return rival.distance_m > player.distance_m;
}

/**
 * Whether a computer car that is still running has its comparison with the player's ended run
 * settled: from here, ranking it as not finished at `distance_m` gives the same as its end.
 */
export function decided(player: Outcome, sofar: { distance_m: number; time_s: number }): boolean {
  // It can no longer be faster; a tie goes to the player.
  if (player.finished) return sofar.time_s >= player.time_s!;
  // It is farther already, and its distance never falls.
  return sofar.distance_m > player.distance_m;
}

/**
 * 1 = first. `rivals` are the ends of the computer cars' runs, or for a `decided` car where it
 * is now, as not finished.
 */
export const placeOf = (player: Outcome, rivals: readonly Outcome[]): number =>
  1 + rivals.filter((rival) => beats(rival, player)).length;
