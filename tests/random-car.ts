/** Random legal and nearly legal cars for the sweeps. */
import { PARTS, type PartId } from '../src/data/parts';
import { newGarage, placePart } from '../src/game/garage';
import type { Blueprint } from '../src/sim/geometry';

const IDS = Object.keys(PARTS) as PartId[];
const OFTEN: PartId[] = ['brick-2x1', 'rocket-t1', 'rocket-t2', 'rocket-t3'];

/** Two wheels under bricks, then a seat, a motor, a battery and anything else on top. */
export function randomCar(random: () => number): Blueprint {
  const below = (n: number) => Math.floor(random() * n);
  const pick = (ids: readonly PartId[]) => ids[below(ids.length)]!;
  const ofKind = (kind: string) => IDS.filter((id) => PARTS[id].kind === kind);
  let state = newGarage(Object.fromEntries(IDS.map((id) => [id, 12])));
  const left = 1 + below(3);
  for (const x of [left, left + 3 + below(3)]) state = placePart(state, pick(ofKind('wheel')), x, 0);
  for (const x of [left, left + 2, left + 4]) state = placePart(state, 'brick-2x1', x, 1);
  const rest = [pick(ofKind('motor')), pick(ofKind('battery')), 'seat' as const];
  for (let i = below(6); i > 0; i--) rest.push(random() < 0.4 ? pick(OFTEN) : pick(IDS));
  for (const id of rest) {
    for (let attempt = 0; attempt < 200; attempt++) {
      const before = state;
      state = placePart(state, id, below(10), below(attempt < 30 ? 4 : 7));
      if (state !== before) break;
    }
  }
  return state.blueprint;
}
