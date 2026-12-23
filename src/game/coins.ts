/** What a run pays, split by source. */
import { COIN_RATES } from '../data/economy';
import type { SimResult } from '../sim/race';

export interface Coins {
  distance: number;
  air: number;
  flips: number;
  finish: number;
  total: number;
}

/** Air time is a sum of steps, so a full second may fall a rounding error short. */
const EPSILON = 1e-9;

export function coinsFor(result: SimResult): Coins {
  const { distance_m, coins } = COIN_RATES.distance;
  const sources = {
    distance: Math.floor(result.distance_m / distance_m) * coins,
    air: Math.floor(result.airtime_s + EPSILON) * COIN_RATES.perAirSecond,
    flips: Math.min(result.flips, COIN_RATES.paidFlips) * COIN_RATES.perFlip,
    finish: result.finished ? COIN_RATES.finish : 0,
  };
  return { ...sources, total: sources.distance + sources.air + sources.flips + sources.finish };
}
