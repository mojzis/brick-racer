import { PHYSICS } from '../data/physics';

export type RunEnd = 'head' | 'fall' | 'finish' | 'battery' | 'broken' | 'slope' | 'timeout' | 'quit';

/** The car still moves after these ends, so the picture plays on (`Race.coast`). */
export const playsOn = (end: RunEnd | undefined): boolean => end === 'head' || end === 'fall';

export interface RunState {
  headOnGround: boolean;
  /** Deep in a gap, or caught in one. */
  fallen?: boolean;
  atFinish: boolean;
  /** Battery empty and the car at rest, or getting nowhere. */
  stopped: boolean;
  /** A motor, a battery or a wheel is missing, so the car can't drive. */
  broken?: boolean;
  /** No charge left. */
  empty?: boolean;
  /** Far behind the farthest point it reached. */
  rolledBack?: boolean;
  atRunCap: boolean;
}

/** Why the run is over, or null. The order settles ties within one step. */
export function runEnd(state: RunState): RunEnd | null {
  const { headOnGround, fallen, atFinish, stopped, broken, empty, rolledBack, atRunCap } = state;
  if (headOnGround) return 'head';
  if (fallen) return 'fall';
  if (atFinish) return 'finish';
  if (stopped) return broken ? 'broken' : 'battery';
  // A car that could still have driven says so: else what stopped it is the reason.
  if (rolledBack) return broken ? 'broken' : empty ? 'battery' : 'slope';
  return atRunCap ? 'timeout' : null;
}

/** Where an empty or caught car last made progress, and how long ago. */
export interface Stall {
  anchor_x_m: number;
  still_s: number;
}

export const startStall = (x_m: number): Stall => ({ anchor_x_m: x_m, still_s: 0 });

/** A car rocking on the spot is never slow for long, but it gets nowhere. The clock runs only while `stuck`. */
export function stepStall(
  stall: Stall,
  { x_m, stuck, dt_s }: { x_m: number; stuck: boolean; dt_s: number },
): Stall {
  const moved = Math.abs(x_m - stall.anchor_x_m) > PHYSICS.stall.distance_m;
  if (!stuck || moved) return startStall(x_m);
  return { ...stall, still_s: stall.still_s + dt_s };
}

export const isStalled = (stall: Stall): boolean => stall.still_s >= PHYSICS.stall.duration_s;

/** Held in a gap, by one wheel or between the rims: it neither falls nor gets out. */
export const isCaught = (stall: Stall): boolean => stall.still_s >= PHYSICS.caught_s;
