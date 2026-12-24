/** Seeded random garage actions, with invariants checked after every one. */
import { describe, expect, it } from 'vitest';
import { GRID } from '../src/data/grid';
import { PARTS, type PartId } from '../src/data/parts';
import { MEADOW } from '../src/data/tracks';
import {
  movePart,
  newGarage,
  placePart,
  remaining,
  removePart,
  type GarageState,
} from '../src/game/garage';
import { checkCar } from '../src/sim/check-car';
import { overlaps, type Blueprint } from '../src/sim/geometry';
import { looseParts } from '../src/sim/loose-parts';
import { createRace } from '../src/sim/race';
import { seededRandom } from '../src/sim/random';
import { REF } from './cars';

const SEED = 1;
const IDS = Object.keys(newGarage().owned) as PartId[];

/** Collects each distinct blueprint reached by an accepted action. */
function sweep(start: GarageState, actions: number, resetEvery: number, area: { width: number; height: number }): Blueprint[] {
  const random = seededRandom(SEED);
  const below = (n: number) => Math.floor(random() * n);
  const seen = new Map<string, Blueprint>();
  let state = start;

  for (let step = 0; step < actions; step++) {
    if (step % resetEvery === 0) state = start;
    const before = state;
    const copy = JSON.stringify(before);
    // Cells and indices run one past each end of the area, or of the parts, so refusals are covered.
    const [x, y] = [below(area.width + 2) - 1, below(area.height + 2) - 1];
    const index = below(before.blueprint.parts.length + 2) - 1;
    const kind = below(3);
    state =
      kind === 0
        ? placePart(before, IDS[below(IDS.length)]!, x, y)
        : kind === 1
          ? movePart(before, index, x, y)
          : removePart(before, index);

    const at = `seed ${SEED}, step ${step}, ${JSON.stringify(state.blueprint.parts)}`;
    expectSound(state, before, copy, at);
    // Refused gives the same reference; anything else is the requested change.
    if (state !== before) {
      const [parts, old] = [state.blueprint.parts, before.blueprint.parts];
      const grown = parts.length - old.length;
      const target = kind === 0 ? parts.at(-1) : parts[index];
      const done =
        kind === 2 ? grown === -1 : grown === (kind === 0 ? 1 : 0) && target?.x === x && target.y === y;
      expect(done, at).toBe(true);
    }
    if (state !== before) {
      const key = state.blueprint.parts.map((p) => `${p.id},${p.x},${p.y}`).sort().join(';');
      seen.set(key, state.blueprint);
    }
  }
  return [...seen.values()];
}

/** A5: nothing lost or duplicated, no overlap, all in bounds, no mutation. */
function expectSound(state: GarageState, before: GarageState, copy: string, at: string): void {
  // Plain conditions first: `expect` on every step of every part is slow.
  const fail = (what: string) => expect.fail(`${what} at ${at}`);
  if (JSON.stringify(before) !== copy) fail('input mutated');
  for (const id of IDS) {
    const placed = state.blueprint.parts.filter((p) => p.id === id).length;
    const left = remaining(state, id);
    if (left < 0 || placed + left !== state.owned[id]) fail(`count of ${id}`);
  }
  const parts = state.blueprint.parts.map((p, index) => ({ ...p, part: PARTS[p.id], index }));
  parts.forEach((a, i) => {
    if (a.x < 0 || a.y < 0 || a.x + a.part.w > GRID.width || a.y + a.part.h > GRID.height) {
      fail('out of bounds');
    }
    if (parts.slice(i + 1).some((b) => overlaps(a, b))) fail('overlap');
  });
}

const looseNames = (blueprint: Blueprint): string =>
  looseParts(blueprint)
    .map((i) => JSON.stringify(blueprint.parts[i]))
    .sort()
    .join();

describe('garage sweep 1: from an empty grid', () => {
  it('keeps the invariants', () => {
    expect(sweep(newGarage(), 2000, Infinity, GRID).length).toBeGreaterThan(0);
  });
});

describe('garage sweep 2: around REF', () => {
  const ref = REF.parts.reduce((state, p) => placePart(state, p.id, p.x, p.y), newGarage());
  let cached: Blueprint[] | undefined;
  // Aimed at the cells around the car: on the whole grid most actions are refused.
  const blueprints = () => (cached ??= sweep(ref, 10_000, 5, { width: 12, height: 8 }));

  it('starts from the whole starter car and keeps the invariants', () => {
    expect(ref.blueprint).toEqual(REF);
    expect(blueprints().length).toBeGreaterThan(0);
  });

  it('has loose parts exactly when checkCar says disconnected, in any part order', () => {
    let withLoose = 0;
    let without = 0;
    for (const blueprint of blueprints()) {
      const check = checkCar(blueprint);
      const disconnected = !check.ok && check.problems.includes('disconnected');
      const count = looseParts(blueprint).length;
      expect(count > 0, JSON.stringify(blueprint)).toBe(disconnected);
      const reversed = { parts: [...blueprint.parts].reverse() };
      expect(looseNames(reversed), JSON.stringify(blueprint)).toBe(looseNames(blueprint));
      if (count > 0) withLoose++;
      else without++;
    }
    expect(withLoose).toBeGreaterThanOrEqual(200);
    expect(without).toBeGreaterThanOrEqual(100);
  });

  it('lets through only cars the sim accepts', () => {
    const valid = blueprints().filter((blueprint) => checkCar(blueprint).ok);
    expect(valid.length).toBeGreaterThanOrEqual(50);
    for (const blueprint of valid) {
      const race = createRace({ blueprint, track: MEADOW });
      race.step({ gas: false, brake: false, tilt: 0 });
      const { parts } = race.view();
      expect(parts).toHaveLength(blueprint.parts.length);
      const finite = parts.every((p) => [p.x_m, p.y_m, p.angle_rad].every(Number.isFinite));
      expect(finite, JSON.stringify(blueprint)).toBe(true);
    }
  });

  it('can fail: the sim rejects a car with loose parts', () => {
    const cut = { parts: REF.parts.filter((p) => !(p.x === 4 && p.y === 1)) };
    expect(() => createRace({ blueprint: cut, track: MEADOW })).toThrow();
  });
});
