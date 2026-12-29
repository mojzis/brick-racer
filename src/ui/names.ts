/** What the parts are called and what they do: shown in the shop; the names also for `aria-label`. */
import type { PartId, PartKind } from '../data/parts';

export const NAMES: Record<PartId, string> = {
  'brick-2x1': 'Brick',
  seat: 'Seat with driver',
  'wheel-small': 'Small wheel',
  'wheel-t1': 'Wheel',
  'motor-small': 'Small motor',
  'motor-t1': 'Motor',
  'battery-small': 'Small battery',
  'wheel-t2': 'Big wheel',
  'wheel-t3': 'Huge wheel',
  'motor-t2': 'Strong motor',
  'motor-t3': 'Super motor',
  'battery-t1': 'Battery 1',
  'battery-t2': 'Battery 2',
  'battery-t3': 'Battery 3',
  'spring-t1': 'Spring 1',
  'spring-t2': 'Spring 2',
  'spring-t3': 'Spring 3',
  'wing-t1': 'Wing 1',
  'wing-t2': 'Wing 2',
  'wing-t3': 'Wing 3',
  'bumper-t1': 'Bumper 1',
  'bumper-t2': 'Bumper 2',
  'bumper-t3': 'Bumper 3',
  'rocket-t1': 'Rocket 1',
  'rocket-t2': 'Rocket 2',
  'rocket-t3': 'Rocket 3',
};

/** One short line per kind on sale; it has to fit a phone's shop header (`e2e/shop-info.spec.ts`). */
export const LINES: Record<Exclude<PartKind, 'seat'>, string> = {
  brick: 'Holds your car together',
  wheel: 'Bigger is faster over bumps',
  motor: 'Faster, but uses more battery',
  battery: 'Drives longer before it is empty',
  spring: 'Put a wheel under for a soft ride',
  wing: 'Slows down spins and flips',
  bumper: 'Takes harder hits than a brick',
  rocket: 'Tap it on your car to point it up',
};
