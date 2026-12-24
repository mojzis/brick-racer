/** Every coin number: what a run pays and what parts cost. */
export const COIN_RATES = {
  /** Paid per full `distance_m`. */
  distance: { distance_m: 10, coins: 5 },
  perAirSecond: 5,
  perFlip: 25,
  /** Flips beyond these pay nothing: holding tilt farms them. */
  paidFlips: 3,
  finish: 50,
  /** For 1st, 2nd and 3rd against the computer cars; 4th gets nothing. */
  place: [50, 30, 15],
  /** The share of every rate paid on a track finished before. Each rate times it is whole. */
  replayPercent: 40,
} as const;

/** Coins per plain brick. */
export const BRICK_PRICE = 20;

export type PricedKind = 'wheel' | 'motor' | 'battery' | 'spring' | 'wing' | 'bumper' | 'rocket';

/** Coins per piece, for tiers 1, 2 and 3. */
export const PRICES: Readonly<Record<PricedKind, readonly [number, number, number]>> = {
  wheel: [90, 250, 600],
  motor: [180, 450, 1000],
  battery: [120, 300, 700],
  spring: [80, 220, 550],
  wing: [100, 260, 650],
  bumper: [60, 180, 500],
  rocket: [200, 500, 1200],
};
