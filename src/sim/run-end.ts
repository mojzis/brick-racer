import { PHYSICS } from '../data/physics';

export type RunEnd = 'head' | 'finish' | 'battery' | 'broken' | 'timeout' | 'quit';

export interface RunState {
  headOnGround: boolean;
  atFinish: boolean;
  /** Battery empty and the car at rest, or getting nowhere. */
  stopped: boolean;
  /** A motor, a battery or a wheel is missing, so the car can't drive. */
  broken?: boolean;
  atRunCap: boolean;
}

/** Why the run is over, or null. The order settles ties within one step. */
export function runEnd({ headOnGround, atFinish, stopped, broken, atRunCap }: RunState): RunEnd | null {
  if (headOnGround) return 'head';
  if (atFinish) return 'finish';
  if (stopped) return broken ? 'broken' : 'battery';
  return atRunCap ? 'timeout' : null;
}

/** Where an empty car last made progress, and how long ago. */
export interface Stall {
  anchor_x_m: number;
  still_s: number;
}

export const startStall = (x_m: number): Stall => ({ anchor_x_m: x_m, still_s: 0 });

/** A car rocking on the spot is never slow for long, but it gets nowhere. */
export function stepStall(
  stall: Stall,
  { x_m, empty, dt_s }: { x_m: number; empty: boolean; dt_s: number },
): Stall {
  const moved = Math.abs(x_m - stall.anchor_x_m) > PHYSICS.stall.distance_m;
  if (!empty || moved) return startStall(x_m);
  return { ...stall, still_s: stall.still_s + dt_s };
}

export const isStalled = (stall: Stall): boolean => stall.still_s >= PHYSICS.stall.duration_s;
