/** Which way over a car went when its driver's head hit the ground. */

const TURN = 2 * Math.PI;

/**
 * The full turns behind the seat when it was last upright, in radians. Completed flips stay in the
 * angle of a body, so how far it has tipped only shows against this.
 */
export const levelAt = (level_rad: number, angle_rad: number): number =>
  Math.cos(angle_rad) > 0 ? Math.round(angle_rad / TURN) * TURN : level_rad;

/** Over backwards, nose first up: a wrapped angle would take a long forward tumble for it. */
export const hasTippedBack = (level_rad: number, angle_rad: number): boolean =>
  angle_rad - level_rad > Math.PI / 2;
