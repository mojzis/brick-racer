/** R7: what the parts cost and what a purchase does. */
import { describe, expect, it } from 'vitest';
import { PARTS } from '../src/data/parts';
import { priceOf, purchase, type Wallet } from '../src/game/shop';

const PRICE_LIST: Record<string, number | null> = {
  'brick-2x1': 20,
  seat: null,
  'wheel-small': null,
  'wheel-t1': 90,
  'wheel-t2': 250,
  'wheel-t3': 600,
  'motor-small': null,
  'motor-t1': 180,
  'motor-t2': 450,
  'motor-t3': 1000,
  'battery-small': null,
  'battery-t1': 120,
  'battery-t2': 300,
  'battery-t3': 700,
  'spring-t1': 80,
  'spring-t2': 220,
  'spring-t3': 550,
  'wing-t1': 100,
  'wing-t2': 260,
  'wing-t3': 650,
  'bumper-t1': 60,
  'bumper-t2': 180,
  'bumper-t3': 500,
  'rocket-t1': 200,
  'rocket-t2': 500,
  'rocket-t3': 1200,
};

describe('purchase', () => {
  it('purchase: every part has the price of the list', () => {
    expect(Object.fromEntries(Object.keys(PARTS).map((id) => [id, priceOf(id)]))).toEqual(PRICE_LIST);
    expect(Object.keys(PRICE_LIST)).toHaveLength(26);
    for (const id of ['nope', 'toString', '__proto__']) expect(priceOf(id), id).toBeNull();
  });

  it('purchase: at the exact price leaves 0 coins and adds one piece', () => {
    for (const [id, price] of Object.entries(PRICE_LIST)) {
      if (price === null) continue;
      const wallet: Wallet = { coins: price, owned: { seat: 1 } };
      expect(purchase(wallet, id)).toEqual({ coins: 0, owned: { seat: 1, [id]: 1 } });
      expect(wallet).toEqual({ coins: price, owned: { seat: 1 } });
    }
    expect(purchase({ coins: 50, owned: { 'brick-2x1': 6 } }, 'brick-2x1')).toEqual({
      coins: 30,
      owned: { 'brick-2x1': 7 },
    });
  });

  it('purchase: one coin short is refused', () => {
    for (const [id, price] of Object.entries(PRICE_LIST)) {
      if (price === null) continue;
      const wallet: Wallet = { coins: price - 1, owned: {} };
      expect(purchase(wallet, id), id).toBe(wallet);
    }
  });

  it('purchase: stops at 99 owned', () => {
    const wallet: Wallet = { coins: 10_000, owned: { 'wheel-t1': 99 } };
    expect(purchase(wallet, 'wheel-t1')).toBe(wallet);
    expect(purchase({ coins: 90, owned: { 'wheel-t1': 98 } }, 'wheel-t1').owned['wheel-t1']).toBe(99);
  });

  it('purchase: a part not on sale is refused', () => {
    const wallet: Wallet = { coins: 10_000, owned: {} };
    for (const id of ['seat', 'wheel-small', 'motor-small', 'battery-small', 'nope', '__proto__']) {
      expect(purchase(wallet, id), id).toBe(wallet);
    }
  });
});
