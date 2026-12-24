/** R16: the bars of the shop follow from the part data. */
import { expect, test } from 'vitest';
import { PARTS, STARTER_INVENTORY, type PartId, type PartKind } from '../src/data/parts';
import { bestOwned, statsOf } from '../src/game/part-stats';
import { priceOf } from '../src/game/shop';
import { LINES, NAMES } from '../src/ui/names';

const SOLD = (Object.keys(PARTS) as PartId[]).filter((id) => priceOf(id) !== null);
const shares = (id: PartId) => Object.fromEntries(statsOf(id).map(({ stat, share }) => [stat, share]));

test.each<[PartId, Record<string, number>]>([
  ['brick-2x1', { weight: 3 / 6 }],
  ['wheel-small', { speed: 0.25 / 0.55, weight: 3 / 6 }],
  ['wheel-t2', { speed: 0.45 / 0.55, weight: 4 / 6 }],
  ['motor-t1', { speed: 30 / 42, power: 102 / 210, drain: 130 / 200 }],
  ['motor-t2', { speed: 36 / 42, power: 150 / 210, drain: 160 / 200 }],
  ['battery-t1', { battery: 4000 / 9000 }],
  ['spring-t2', { softness: (3.7 / 4.3) ** 2 }],
  ['wing-t1', { steadiness: 20 / 80 }],
  ['bumper-t2', { height: 2 / 3, weight: 5 / 6 }],
  ['rocket-t2', { power: 450 / 650, burn: 2.5 / 3 }],
])('part stats: the shares of %s', (id, expected) => {
  const found = shares(id);
  expect(Object.keys(found)).toEqual(Object.keys(expected));
  for (const [stat, share] of Object.entries(expected)) expect(found[stat], stat).toBeCloseTo(share, 9);
});

test('part stats: 1 to 3 bars for each of the 22 parts on sale, above 0 and at most 1', () => {
  expect(SOLD).toHaveLength(22);
  for (const id of SOLD) {
    const stats = statsOf(id);
    expect(stats.length, id).toBeGreaterThanOrEqual(1);
    expect(stats.length, id).toBeLessThanOrEqual(3);
    for (const { stat, share } of stats) {
      expect(share, `${id} ${stat}`).toBeGreaterThan(0);
      expect(share, `${id} ${stat}`).toBeLessThanOrEqual(1);
    }
  }
});

test('part stats: every share but weight rises with the tier, up to a full bar', () => {
  let compared = 0;
  for (const kind of ['wheel', 'motor', 'battery', 'spring', 'wing', 'bumper', 'rocket'] as PartKind[]) {
    const tiers = Object.values(PARTS).filter((p) => p.kind === kind).sort((a, b) => a.tier - b.tier);
    const rows = tiers.map(({ id }) => shares(id));
    for (const stat of Object.keys(rows[0]!).filter((name) => name !== 'weight')) {
      for (let i = 1; i < rows.length; i++, compared++) {
        expect(rows[i]![stat], `${tiers[i]!.id} ${stat}`).toBeGreaterThan(rows[i - 1]![stat]!);
      }
      expect(rows.at(-1)![stat], `${kind} ${stat}`).toBe(1);
    }
  }
  expect(compared).toBe(3 + 9 + 3 + 2 + 2 + 2 + 4);
});

test('part stats: best owned is the highest tier with a count above 0', () => {
  expect(bestOwned('wheel', { 'wheel-small': 2, 'wheel-t2': 1 })).toBe('wheel-t2');
  expect(bestOwned('wheel', { 'wheel-small': 2, 'wheel-t1': 1, 'wheel-t3': 0 })).toBe('wheel-t1');
  expect(bestOwned('motor', STARTER_INVENTORY)).toBe('motor-small');
  expect(bestOwned('brick', STARTER_INVENTORY)).toBe('brick-2x1');
  for (const kind of ['spring', 'wing', 'bumper', 'rocket'] as const) {
    expect(bestOwned(kind, STARTER_INVENTORY), kind).toBeNull();
  }
});

test('part stats: every part on sale has its own name, and its kind a line', () => {
  expect(new Set(SOLD.map((id) => NAMES[id])).size).toBe(22);
  const kinds = new Set(SOLD.map((id) => PARTS[id].kind));
  expect(Object.keys(LINES).sort()).toEqual([...kinds].sort());
  // Not that it never falls off: it goes with what it hangs on (`src/sim/breaking.ts`).
  expect(LINES.bumper).toBe('Takes harder hits than a brick');
  for (const line of Object.values(LINES)) expect(line).toMatch(/^[A-Z][\w ,]+$/);
});
