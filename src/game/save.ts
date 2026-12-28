/** The saved game: one record under one localStorage key. Stored text is data, never trusted. */
import { GRID, GRID_V1 } from '../data/grid';
import { PARTS, STARTER_INVENTORY, type PartId } from '../data/parts';
import { findPart, overlaps, type Blueprint, type PlacedPart } from '../sim/geometry';
import type { GarageState } from './garage';
import { MOST_OWNED } from './own';

export const SAVE_KEY = 'brick-racer:save';

export interface SaveV1 {
  version: 1;
  coins: number;
  owned: GarageState['owned'];
  blueprint: Blueprint;
  /**
   * The grid the blueprint was built on. A save without it is from the 12 x 8 grid. Its value is
   * never read: that it is there says enough.
   */
  grid: { width: number; height: number };
  /** Best distance by track id. */
  best_m: Readonly<Partial<Record<string, number>>>;
  /** Best time of a finished run by track id. */
  best_s: Readonly<Partial<Record<string, number>>>;
  /** The settings toggle. */
  computerCars: boolean;
}

const size = { width: GRID.width, height: GRID.height };

export const newSave = (): SaveV1 => ({
  version: 1,
  coins: 0,
  owned: { ...STARTER_INVENTORY },
  blueprint: { parts: [] },
  grid: size,
  best_m: {},
  best_s: {},
  computerCars: false,
});

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function readOwned(stored: unknown): Partial<Record<PartId, number>> {
  const owned: Partial<Record<PartId, number>> = {};
  for (const [id, count] of Object.entries(isObject(stored) ? stored : {})) {
    const part = findPart(id);
    if (part && Number.isInteger(count) && Number(count) >= 1 && Number(count) <= MOST_OWNED) {
      owned[part.id] = Number(count);
    }
  }
  // Never less than a new game has, so the game can always be played.
  for (const id of Object.keys(STARTER_INVENTORY) as PartId[]) {
    owned[id] = Math.max(owned[id] ?? 0, STARTER_INVENTORY[id]!);
  }
  return owned;
}

/**
 * Parts on a grid, loose ones included: `placePart` would refuse those, so each is checked
 * on its own for being known, on the grid, free and owned.
 */
function readBlueprint(
  stored: unknown,
  owned: GarageState['owned'],
  grid: { width: number; height: number },
): Blueprint {
  const entries: unknown[] = isObject(stored) && Array.isArray(stored.parts) ? stored.parts : [];
  const placed: PlacedPart[] = [];
  for (const entry of entries) {
    if (!isObject(entry)) continue;
    const { id, x, y } = entry;
    const part = typeof id === 'string' ? findPart(id) : undefined;
    if (!part || typeof x !== 'number' || typeof y !== 'number') continue;
    if (!Number.isInteger(x) || !Number.isInteger(y)) continue;
    if (x < 0 || y < 0 || x + part.w > grid.width || y + part.h > grid.height) continue;
    const up = part.kind === 'rocket' && entry.up === true;
    const next: PlacedPart = { part, index: placed.length, x, y, ...(up && { up }) };
    if (placed.some((other) => overlaps(next, other))) continue;
    if (placed.filter((other) => other.part === part).length >= (owned[part.id] ?? 0)) continue;
    placed.push(next);
  }
  return { parts: placed.map(({ part, x, y, up }) => ({ id: part.id, x, y, ...(up && { up }) })) };
}

/** A build from the 12 x 8 grid, moved as a whole to the bottom middle of the grid. */
function toBottomMiddle({ parts }: Blueprint): Blueprint {
  if (parts.length === 0) return { parts };
  const left = Math.min(...parts.map((p) => p.x));
  const right = Math.max(...parts.map((p) => p.x + PARTS[p.id].w));
  const dx = Math.floor((GRID.width - (right - left)) / 2) - left;
  const dy = -Math.min(...parts.map((p) => p.y));
  return { parts: parts.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })) };
}

/** The finite numbers of a record that `fits`, by track id. */
function readRecords(stored: unknown, fits: (value: number) => boolean): SaveV1['best_m'] {
  return Object.fromEntries(
    Object.entries(isObject(stored) ? stored : {}).filter(
      (entry): entry is [string, number] => Number.isFinite(entry[1]) && fits(Number(entry[1])),
    ),
  );
}

/** Never throws. What can't be read is dropped; unknown fields are ignored. */
export function readSave(text: string | null): SaveV1 {
  let stored: unknown;
  try {
    stored = JSON.parse(text ?? 'null');
  } catch {
    return newSave();
  }
  if (!isObject(stored) || stored.version !== 1) return newSave();
  const { coins } = stored;
  const owned = readOwned(stored.owned);
  return {
    version: 1,
    coins: Number.isSafeInteger(coins) && Number(coins) >= 0 ? Number(coins) : 0,
    owned,
    blueprint: Object.hasOwn(stored, 'grid')
      ? readBlueprint(stored.blueprint, owned, GRID)
      : toBottomMiddle(readBlueprint(stored.blueprint, owned, GRID_V1)),
    grid: size,
    best_m: readRecords(stored.best_m, (m) => m >= 0),
    best_s: readRecords(stored.best_s, (s) => s > 0),
    computerCars: stored.computerCars === true,
  };
}

// Storage may be blocked, full or throw on access: the game then goes on in memory.

export function loadSave(): SaveV1 {
  try {
    return readSave(localStorage.getItem(SAVE_KEY));
  } catch {
    return newSave();
  }
}

export function storeSave(save: SaveV1): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Nothing to do: the state in memory stays right until the page closes.
  }
}
