import { describe, expect, it } from 'vitest';
import { PRICES } from '../src/data/economy';

describe('economy', () => {
  it('prices all 7 kinds, in positive whole coins rising with the tier', () => {
    expect(Object.keys(PRICES).sort()).toEqual(
      ['battery', 'bumper', 'motor', 'rocket', 'spring', 'wheel', 'wing'],
    );
    for (const prices of Object.values(PRICES)) {
      expect(prices).toHaveLength(3);
      for (const price of prices) {
        expect(Number.isInteger(price) && price > 0).toBe(true);
      }
      expect(prices[0]).toBeLessThan(prices[1]);
      expect(prices[1]).toBeLessThan(prices[2]);
    }
  });
});
