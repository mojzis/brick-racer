/** What the shop sells and what it costs. */
import { BRICK_PRICE, PRICES, type PricedKind } from '../data/economy';
import { findPart } from '../sim/geometry';
import type { GarageState } from './garage';
import { MOST_OWNED } from './own';

export interface Wallet {
  coins: number;
  owned: GarageState['owned'];
}

/** Coins for one piece; null for what is not for sale. */
export function priceOf(id: string): number | null {
  const part = findPart(id);
  if (!part) return null;
  if (part.kind === 'brick') return BRICK_PRICE;
  if (part.kind === 'seat' || part.tier === 0) return null;
  return PRICES[part.kind satisfies PricedKind][part.tier - 1] ?? null;
}

export function canBuy({ coins, owned }: Wallet, id: string): boolean {
  const price = priceOf(id);
  const part = findPart(id);
  return !!part && price !== null && price <= coins && (owned[part.id] ?? 0) < MOST_OWNED;
}

/** One piece more for its price; a refused purchase returns the wallet it was given. */
export function purchase<T extends Wallet>(wallet: T, id: string): T {
  if (!canBuy(wallet, id)) return wallet;
  const part = findPart(id)!;
  return {
    ...wallet,
    coins: wallet.coins - priceOf(id)!,
    owned: { ...wallet.owned, [part.id]: (wallet.owned[part.id] ?? 0) + 1 },
  };
}
