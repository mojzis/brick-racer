export type RunEnd = 'head' | 'finish' | 'battery' | 'timeout';

export interface RunState {
  headOnGround: boolean;
  atFinish: boolean;
  /** Battery empty and the car at rest. */
  stopped: boolean;
  atRunCap: boolean;
}

/** Why the run is over, or null. The order settles ties within one step. */
export function runEnd({ headOnGround, atFinish, stopped, atRunCap }: RunState): RunEnd | null {
  if (headOnGround) return 'head';
  if (atFinish) return 'finish';
  if (stopped) return 'battery';
  return atRunCap ? 'timeout' : null;
}
