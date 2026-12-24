/** `?own=rocket-t1:1,seat:1` as owned parts; only the QA build reads it. */
import { findPart } from '../sim/geometry';
import type { PartId } from '../data/parts';
import type { GarageState } from './garage';

/** The most of one part that can be owned. The grid holds more of the small ones. */
export const MOST_OWNED = 99;

/** Unknown ids and bad counts are ignored; undefined if nothing is left. */
export function parseOwn(query: string): GarageState['owned'] | undefined {
  const owned: Partial<Record<PartId, number>> = {};
  for (const entry of new URLSearchParams(query).get('own')?.split(',') ?? []) {
    const [id = '', count = '', ...rest] = entry.split(':');
    const part = findPart(id);
    const n = /^\d+$/.test(count) ? Number(count) : 0;
    if (part && rest.length === 0 && n >= 1 && n <= MOST_OWNED) owned[part.id] = n;
  }
  return Object.keys(owned).length > 0 ? owned : undefined;
}
