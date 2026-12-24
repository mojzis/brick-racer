import { describe, expect, it } from 'vitest';
import { STARTER_INVENTORY, type PartId } from '../src/data/parts';
import {
  canPlace,
  movePart,
  newGarage,
  placePart,
  remaining,
  removePart,
  type GarageState,
} from '../src/game/garage';

/** A new garage with one brick at (4,1), covering x 4 and 5. */
const withBrick = () => placePart(newGarage(), 'brick-2x1', 4, 1);

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

describe('garage', () => {
  it('starts with an empty grid and the starter parts', () => {
    const state = newGarage();
    expect(state.blueprint.parts).toEqual([]);
    expect(state.owned).toEqual(STARTER_INVENTORY);
    expect(remaining(state, 'brick-2x1')).toBe(6);
    expect(remaining(state, 'wheel-t1')).toBe(0);
  });

  it.each([
    [0, 0],
    [10, 7],
    [4, 4],
  ])('places the first part anywhere, here %i,%i', (x, y) => {
    const state = placePart(newGarage(), 'brick-2x1', x, y);
    expect(state.blueprint.parts).toEqual([{ id: 'brick-2x1', x, y }]);
    expect(remaining(state, 'brick-2x1')).toBe(5);
  });

  it('R14 a part fits in each corner of the 24 x 12 grid and not past it', () => {
    const empty = newGarage();
    for (const [x, y] of [[0, 0], [23, 0], [0, 11], [23, 11]] as const) {
      expect(canPlace(empty, 'motor-small', x, y), `${x},${y}`).toBe(true);
    }
    for (const [x, y] of [[24, 0], [0, 12], [-1, 0], [0, -1]] as const) {
      expect(canPlace(empty, 'motor-small', x, y), `${x},${y}`).toBe(false);
    }
    expect(canPlace(empty, 'brick-2x1', 23, 0)).toBe(false);
    expect(canPlace(empty, 'seat', 0, 11)).toBe(false);
  });

  it.each([
    { why: 'left of the grid', x: -1, y: 1 },
    { why: 'right of the grid', x: 23, y: 1 },
    { why: 'below the grid', x: 4, y: -1 },
    { why: 'above the grid', x: 4, y: 12 },
    { why: 'between cells', x: 4.5, y: 2 },
    { why: 'overlapping', x: 4, y: 1 },
    { why: 'partly overlapping', x: 5, y: 1 },
    { why: 'apart', x: 8, y: 5 },
    { why: 'touching a corner only', x: 6, y: 2 },
  ])('refuses a part $why', ({ x, y }) => {
    const state = withBrick();
    expect(canPlace(state, 'brick-2x1', x, y)).toBe(false);
    expect(placePart(state, 'brick-2x1', x, y)).toBe(state);
  });

  it('accepts a part sharing an edge, also with a wheel or a loose part', () => {
    let state = placePart(withBrick(), 'wheel-small', 6, 1);
    state = placePart(state, 'wheel-small', 7, 1);
    expect(state.blueprint.parts).toHaveLength(3);
    state = placePart(state, 'motor-small', 8, 1);
    expect(state.blueprint.parts).toHaveLength(4);
  });

  it('refuses a part that is used up or not owned', () => {
    const state = placePart(newGarage(), 'seat', 0, 0);
    expect(placePart(state, 'seat', 1, 0)).toBe(state);
    expect(placePart(state, 'wheel-t1', 1, 0)).toBe(state);
    expect(placePart(state, 'rocket' as PartId, 1, 0)).toBe(state);
  });

  it('moves a part, not counting it as a neighbour of itself', () => {
    const state = placePart(withBrick(), 'motor-small', 4, 2);
    expect(movePart(state, 1, 6, 1).blueprint.parts).toEqual([
      { id: 'brick-2x1', x: 4, y: 1 },
      { id: 'motor-small', x: 6, y: 1 },
    ]);
    // One cell up touches nothing but where the motor was.
    expect(movePart(state, 1, 4, 3)).toBe(state);
    // A move may overlap the part's own old cells.
    expect(movePart(state, 0, 3, 1).blueprint.parts[0]).toEqual({ id: 'brick-2x1', x: 3, y: 1 });
  });

  it('refuses to move onto another part or a part that does not exist', () => {
    const state = placePart(withBrick(), 'motor-small', 4, 2);
    expect(movePart(state, 1, 5, 1)).toBe(state);
    expect(movePart(state, 2, 6, 1)).toBe(state);
  });

  it('removes a part and gets it back', () => {
    const state = removePart(withBrick(), 0);
    expect(state.blueprint.parts).toEqual([]);
    expect(remaining(state, 'brick-2x1')).toBe(6);
    expect(removePart(state, 0)).toBe(state);
    expect(removePart(state, -1)).toBe(state);
  });

  it('never changes the state it is given', () => {
    const state: GarageState = deepFreeze(placePart(withBrick(), 'seat', 4, 2));
    const copy = structuredClone(state);
    placePart(state, 'motor-small', 6, 1);
    movePart(state, 1, 6, 1);
    removePart(state, 0);
    expect(state).toEqual(copy);
  });
});
