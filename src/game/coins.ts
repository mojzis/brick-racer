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

/** `place` is null in a race without computer cars. */
export function coinsFor(result: SimResult, place: number | null = null): Coins {
  const { distance_m, coins } = COIN_RATES.distance;
  const sources = {
    distance: Math.floor(result.distance_m / distance_m) * coins,
    air: Math.floor(result.airtime_s + EPSILON) * COIN_RATES.perAirSecond,
    flips: Math.min(result.flips, COIN_RATES.paidFlips) * COIN_RATES.perFlip,
    finish: result.finished ? COIN_RATES.finish : 0,
    place: place === null ? 0 : (COIN_RATES.place[place - 1] ?? 0),
  };
  return { ...sources, total: Object.values(sources).reduce((sum, coins) => sum + coins, 0) };
}
