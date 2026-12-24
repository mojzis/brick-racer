/** What a run pays, split by source. */
import { COIN_RATES } from '../data/economy';
import type { SimResult } from '../sim/race';

export interface Coins {
  distance: number;
  air: number;
  flips: number;
  finish: number;
  place: number;
  total: number;
}

/** Air time is a sum of steps, so a full second may fall a rounding error short. */
const EPSILON = 1e-9;

/** A rate as it is paid; `finishedBefore`: on a track driven to its end in an earlier run. */
const payAt = (rate: number, finishedBefore: boolean): number =>
  finishedBefore ? (rate * COIN_RATES.replayPercent) / 100 : rate;

/** What reaching the finish pays, without distance, air, flips and place. */
export const finishPay = (finishedBefore: boolean): number =>
  payAt(COIN_RATES.finish, finishedBefore);

/**
 * `place` is null in a race without computer cars. `finishedBefore`: the track was driven to its
 * end in an earlier run.
 */
export function coinsFor(
  result: SimResult,
  place: number | null = null,
  finishedBefore = false,
): Coins {
  const pay = (rate: number) => payAt(rate, finishedBefore);
  const { distance_m, coins } = COIN_RATES.distance;
  const sources = {
    distance: Math.floor(result.distance_m / distance_m) * pay(coins),
    air: Math.floor(result.airtime_s + EPSILON) * pay(COIN_RATES.perAirSecond),
    flips: Math.min(result.flips, COIN_RATES.paidFlips) * pay(COIN_RATES.perFlip),
    finish: result.finished ? finishPay(finishedBefore) : 0,
    place: place === null ? 0 : pay(COIN_RATES.place[place - 1] ?? 0),
  };
  return { ...sources, total: Object.values(sources).reduce((sum, coins) => sum + coins, 0) };
}
