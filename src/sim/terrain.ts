import type { Track } from '../data/tracks';
import { seededRandom } from './random';

export interface Point {
  x: number;
  y: number;
}

/** The ground line of a track, hand-made points cut into short pieces with bumps. */
export function buildGround(track: Track): Point[] {
  const { seed, height_m, spacing_m, from_m, to_m } = track.bumps;
  const random = seededRandom(seed);
  const ground: Point[] = [];

  track.points.forEach(([x, y], i) => {
    const previous = track.points[i - 1];
    if (previous) {
      const [fromX, fromY] = previous;
      const pieces = Math.max(1, Math.round((x - fromX) / spacing_m));
      for (let piece = 1; piece < pieces; piece++) {
        const share = piece / pieces;
        const at = fromX + (x - fromX) * share;
        const bump = at >= from_m && at <= to_m ? (random() * 2 - 1) * height_m : 0;
        ground.push({ x: at, y: fromY + (y - fromY) * share + bump });
      }
    }
    ground.push({ x, y });
  });
  return ground;
}
