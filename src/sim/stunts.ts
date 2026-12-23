import { PHYSICS } from '../data/physics';

/** Air time and flips so far, plus the airborne stretch in progress. */
export interface Stunts {
  airtime_s: number;
  flips: number;
  /** False during the initial drop, which counts for nothing. */
  hasLanded: boolean;
  stretch_s: number;
  /** Net rotation in this stretch. */
  turn_rad: number;
  angle_rad: number;
}

export interface StuntStep {
  /** No part of the car is on the ground. */
  airborne: boolean;
  angle_rad: number;
  dt_s: number;
  headHit: boolean;
}

export const NO_STUNTS: Stunts = {
  airtime_s: 0,
  flips: 0,
  hasLanded: false,
  stretch_s: 0,
  turn_rad: 0,
  angle_rad: 0,
};

const TURN = 2 * Math.PI;
/** Absorbs the rounding of summed steps and angles. */
const EPSILON = 1e-9;

/** The smallest rotation that leads from one angle to another, in (-π, π]. */
export function wrapAngle(angle_rad: number): number {
  return angle_rad - TURN * Math.ceil((angle_rad - Math.PI) / TURN);
}

export function stepStunts(stunts: Stunts, step: StuntStep): Stunts {
  const { airborne, angle_rad, dt_s, headHit } = step;
  if (!airborne) return { ...land(stunts, headHit), hasLanded: true, angle_rad };
  if (!stunts.hasLanded) return { ...stunts, angle_rad };
  return {
    ...stunts,
    stretch_s: stunts.stretch_s + dt_s,
    turn_rad: stunts.turn_rad + wrapAngle(angle_rad - stunts.angle_rad),
    angle_rad,
  };
}

/** Counts the stretch in progress; call at touchdown or at the finish. */
export function land(stunts: Stunts, headHit = false): Stunts {
  const counts = stunts.stretch_s >= PHYSICS.minAirtime_s - EPSILON;
  const turns = Math.floor((Math.abs(stunts.turn_rad) + PHYSICS.flipTolerance_rad) / TURN + EPSILON);
  return {
    ...stunts,
    airtime_s: stunts.airtime_s + (counts ? stunts.stretch_s : 0),
    flips: stunts.flips + (counts && !headHit ? turns : 0),
    stretch_s: 0,
    turn_rad: 0,
  };
}
