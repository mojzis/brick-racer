import type { Track } from '../data/tracks';
import { seededRandom } from './random';

export interface Point {
  x: number;
  y: number;
  /** A left rim: no ground from here to the next point. */
  gap?: true;
}

/** The ground line of a track, hand-made points cut into short pieces with bumps. */
export function buildGround(track: Track): Point[] {
  const { seed, height_m, spacing_m, from_m, to_m } = track.bumps;
  const random = seededRandom(seed);
  const rims = new Set(track.gaps);
  const ground: Point[] = [];

  track.points.forEach(([x, y], i) => {
    const previous = track.points[i - 1];
    if (previous && !rims.has(previous[0])) {
      const [fromX, fromY] = previous;
      const pieces = Math.max(1, Math.round((x - fromX) / spacing_m));
      for (let piece = 1; piece < pieces; piece++) {
        const share = piece / pieces;
        const at = fromX + (x - fromX) * share;
        const bump = at >= from_m && at <= to_m ? (random() * 2 - 1) * height_m : 0;
        ground.push({ x: at, y: fromY + (y - fromY) * share + bump });
      }
    }
    ground.push(rims.has(x) ? { x, y, gap: true } : { x, y });
  });
  return ground;
}

/** The ground line cut at its gaps, from left to right; one piece without any. */
export function ledgesOf(ground: readonly Point[]): Point[][] {
  const ledges: Point[][] = [];
  let from = 0;
  ground.forEach(({ gap }, i) => {
    if (!gap && i < ground.length - 1) return;
    ledges.push(ground.slice(from, i + 1));
    from = i + 1;
  });
  return ledges;
}
