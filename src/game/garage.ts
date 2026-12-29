/** The garage model: what is owned, what is built, and which placements are allowed. */
import { GRID } from '../data/grid';
import { STARTER_INVENTORY, type PartId } from '../data/parts';
import { findPart, overlaps, touches, type Blueprint, type PlacedPart } from '../sim/geometry';

export interface GarageState {
  owned: Readonly<Partial<Record<PartId, number>>>;
  blueprint: Blueprint;
}

export function newGarage(owned: GarageState['owned'] = STARTER_INVENTORY): GarageState {
  return { owned: { ...owned }, blueprint: { parts: [] } };
}

/** Owned and not on the grid. */
export function remaining(state: GarageState, id: PartId): number {
  const used = state.blueprint.parts.filter((p) => p.id === id).length;
  return (state.owned[id] ?? 0) - used;
}

/**
 * Inside the grid, on free cells and sharing an edge with some part; anywhere on an empty
 * grid (R1). `moving` is the index of the part being moved, which doesn't count.
 */
export function canPlace(
  state: GarageState,
  id: PartId,
  x: number,
  y: number,
  moving?: number,
): boolean {
  const part = findPart(id);
  if (!part || !Number.isInteger(x) || !Number.isInteger(y)) return false;
  if (x < 0 || y < 0 || x + part.w > GRID.width || y + part.h > GRID.height) return false;

  const placed: PlacedPart = { part, index: -1, x, y };
  const others = state.blueprint.parts.flatMap((p, index): PlacedPart[] => {
    const other = findPart(p.id);
    return other && index !== moving ? [{ part: other, index, x: p.x, y: p.y }] : [];
  });
  if (others.some((other) => overlaps(placed, other))) return false;
  return others.length === 0 || others.some((other) => touches(placed, other));
}

const UP = { up: true } as const;

// Each action returns the state it was given when it is refused.

export function placePart(state: GarageState, id: PartId, x: number, y: number): GarageState {
  if (remaining(state, id) <= 0 || !canPlace(state, id, x, y)) return state;
  return { ...state, blueprint: { parts: [...state.blueprint.parts, { id, x, y }] } };
}

export function movePart(state: GarageState, index: number, x: number, y: number): GarageState {
  const part = state.blueprint.parts[index];
  if (!part || !canPlace(state, part.id, x, y, index)) return state;
  const parts = state.blueprint.parts.map((p, i) => (i === index ? { ...p, x, y } : p));
  return { ...state, blueprint: { parts } };
}

/** Points a rocket up, or forward again; every other part looks the same all ways. */
export function turnPart(state: GarageState, index: number): GarageState {
  const placed = state.blueprint.parts[index];
  if (!placed || findPart(placed.id)?.kind !== 'rocket') return state;
  const { id, x, y, up } = placed;
  const parts = state.blueprint.parts.map((p, i) => (i === index ? { id, x, y, ...(!up && UP) } : p));
  return { ...state, blueprint: { parts } };
}

export function removePart(state: GarageState, index: number): GarageState {
  if (!state.blueprint.parts[index]) return state;
  const parts = state.blueprint.parts.filter((_, i) => i !== index);
  return { ...state, blueprint: { parts } };
}
