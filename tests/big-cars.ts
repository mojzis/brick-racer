/** Cars that need the 24 x 12 grid, or fill the old one. */
import { PARTS, type PartId } from '../src/data/parts';
import { newGarage, placePart } from '../src/game/garage';
import type { Blueprint, BlueprintPart } from '../src/sim/geometry';

const IDS = Object.keys(PARTS) as PartId[];

/**
 * A block of `w` x `h` cells: wheels all along row 0, then bricks, with the seat's lower cell at
 * `seatX`, `seatY`. The cells no brick fits are motors and batteries.
 */
export function blockCar(w: number, h: number, seatX: number, seatY: number): Blueprint {
  const parts: BlueprintPart[] = [{ id: 'seat', x: seatX, y: seatY }];
  for (let x = 0; x < w; x += 3) parts.push({ id: 'wheel-t3', x, y: 0 });
  const free = (x: number, y: number) => x < w && !(x === seatX && (y === seatY || y === seatY + 1));
  let singles = 0;
  for (let y = 1; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!free(x, y)) continue;
      // The first four cells of the lowest row carry the drive.
      if (free(x + 1, y) && !(y === 1 && x < 4)) parts.push({ id: 'brick-2x1', x: x++, y });
      else parts.push({ id: singles++ % 2 === 0 ? 'motor-t3' : 'battery-t3', x, y });
    }
  }
  return { parts };
}

/** A long row of bricks on wheels with anything built on and under it. */
export function randomBigCar(random: () => number): Blueprint {
  const below = (n: number) => Math.floor(random() * n);
  const pick = (ids: readonly PartId[]) => ids[below(ids.length)]!;
  const ofKind = (kind: string) => IDS.filter((id) => PARTS[id].kind === kind);
  let state = newGarage(Object.fromEntries(IDS.map((id) => [id, 99])));
  const bricks = 3 + below(9);
  const left = below(24 - 2 * bricks + 1);
  for (let i = 0; i < bricks; i++) state = placePart(state, 'brick-2x1', left + 2 * i, 1);
  for (let x = left; x < left + 2 * bricks; x += 2 + below(4)) {
    state = placePart(state, pick(ofKind('wheel')), x, 0);
  }
  // One small battery: a big charge only makes the run, and the test, longer.
  const others = IDS.filter((id) => PARTS[id].kind !== 'battery');
  const rest: PartId[] = ['seat', 'motor-t3', 'battery-small'];
  for (let i = 14 + below(30); i > 0; i--) rest.push(random() < 0.6 ? 'brick-2x1' : pick(others));
  for (const id of rest) {
    for (let attempt = 0; attempt < 100; attempt++) {
      const before = state;
      state = placePart(state, id, left + below(2 * bricks), below(12));
      if (state !== before) break;
    }
  }
  return state.blueprint;
}

/** Cells from the leftmost to the rightmost and from the lowest to the highest part. */
export function sizeOf({ parts }: Blueprint): { w: number; h: number } {
  const span = (from: number[], to: number[]) => Math.max(...to) - Math.min(...from);
  return {
    w: span(parts.map((p) => p.x), parts.map((p) => p.x + PARTS[p.id].w)),
    h: span(parts.map((p) => p.y), parts.map((p) => p.y + PARTS[p.id].h)),
  };
}
