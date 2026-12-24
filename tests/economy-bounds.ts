/** The bound of C6 (docs/pitch.md), for one run of the starter car. */
import { expect } from 'vitest';
import { PRICES } from '../src/data/economy';

export function expectC6Coins(coins: number): void {
  const [motor, wheel] = [PRICES.motor[0], PRICES.wheel[0]];
  expect(coins).toBeGreaterThanOrEqual(Math.min(...Object.values(PRICES).map((p) => p[0])));
  expect(coins).toBeLessThan(motor);
  // Six such runs buy the tier-1 motor and both tier-1 wheels, three don't.
  expect(3 * coins).toBeLessThan(motor + 2 * wheel);
  expect(6 * coins).toBeGreaterThanOrEqual(motor + 2 * wheel);
}
