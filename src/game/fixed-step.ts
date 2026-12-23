/** Turns elapsed time into whole sim steps. A slow frame slows the game, it never jumps. */
import { PHYSICS } from '../data/physics';

export interface FrameSteps {
  steps: number;
  /** Time not yet stepped, to pass in next frame. */
  carry_s: number;
  /** How far into the next step the frame is, 0 to 1: for drawing between two views. */
  share: number;
}

/** Absorbs the rounding of summed frame times. */
const EPSILON = 1e-9;

export function frameSteps(carry_s: number, elapsed_s: number): FrameSteps {
  const { step_s, maxStepsPerFrame } = PHYSICS;
  const due_s = carry_s + Math.max(0, elapsed_s);
  const whole = Math.floor(due_s / step_s + EPSILON);
  const steps = Math.min(whole, maxStepsPerFrame);
  const left_s = whole > maxStepsPerFrame ? 0 : Math.max(0, due_s - steps * step_s);
  return { steps, carry_s: left_s, share: left_s / step_s };
}
