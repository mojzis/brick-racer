/** Which part of a car is drawn over which. */
import { findPart, type Blueprint } from '../sim/geometry';

/**
 * The indices of the parts, first drawn first: row by row from the bottom, so that a part covers
 * the studs it stands on, then the wheels. It doesn't depend on when a part was placed.
 */
export function drawOrder({ parts }: Blueprint): number[] {
  const layer = (index: number) => (findPart(parts[index]!.id)?.kind === 'wheel' ? 1 : 0);
  return parts
    .map((_, index) => index)
    .sort((a, b) => layer(a) - layer(b) || parts[a]!.y - parts[b]!.y || parts[a]!.x - parts[b]!.x);
}
