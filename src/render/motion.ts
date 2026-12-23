/** The two small motions of the garage, as functions of the share of their time that has passed. */

export type MotionKind = 'snap' | 'wobble';

export const MOTION_MS: Readonly<Record<MotionKind, number>> = { snap: 200, wobble: 240 };

export interface Pose {
  /** About the middle of the part. */
  scale: number;
  /** To the right, in cells. */
  shift: number;
}

/** At rest at both ends, and calmer towards the end. */
export function poseAt(kind: MotionKind, share: number): Pose {
  if (share <= 0 || share >= 1) return { scale: 1, shift: 0 };
  const calming = 1 - share;
  return kind === 'snap'
    ? { scale: 1 + 0.14 * Math.sin(share * 2 * Math.PI) * calming, shift: 0 }
    : { scale: 1, shift: 0.12 * Math.sin(share * 4 * Math.PI) * calming };
}
