import { describe, expect, it } from 'vitest';
import type { PartKind } from '../src/data/parts';
import { PARTS } from '../src/data/parts';
import { checkCar } from '../src/sim/check-car';
import type { Blueprint, BlueprintPart } from '../src/sim/geometry';
import { LOW, REF, TALL, UPGRADED } from './cars';

const without = (kind: PartKind): Blueprint => ({
  parts: REF.parts.filter((p) => PARTS[p.id].kind !== kind),
});
const plus = (...parts: BlueprintPart[]): Blueprint => ({ parts: [...REF.parts, ...parts] });
const fails = (missing: string[], problems: string[]) => ({ ok: false, missing, problems });

describe('C5 invalid car blocked', () => {
  it('C5 accepts the starter car', () => {
    expect(checkCar(REF)).toEqual({ ok: true });
  });

  // Removing the seat or a middle part leaves the rest touching in REF.
  it.each(['seat', 'wheel', 'motor', 'battery'] as const)('C5 names a missing %s', (kind) => {
    expect(checkCar(without(kind))).toEqual(fails([kind], []));
  });
});

describe('checkCar', () => {
  it('accepts the other reference layouts', () => {
    for (const car of [UPGRADED, TALL, LOW]) expect(checkCar(car)).toEqual({ ok: true });
  });

  it('lists all four kinds, in order, for an empty blueprint', () => {
    expect(checkCar({ parts: [] })).toEqual(fails(['seat', 'wheel', 'motor', 'battery'], []));
  });

  it('reports a loose wheel as disconnected', () => {
    const parts = REF.parts.map((p) => (p.x === 7 && p.y === 0 ? { ...p, x: 9 } : p));
    expect(checkCar({ parts })).toEqual(fails([], ['disconnected']));
  });

  it('reports a wheel that only touches another wheel as disconnected', () => {
    const car = plus({ id: 'wheel-small', x: 8, y: 0 });
    expect(checkCar(car)).toEqual(fails([], ['disconnected']));
  });

  it('does not let a wheel connect two parts', () => {
    // The brick at (8,0) touches the wheel at (7,0) and nothing else.
    const car = plus({ id: 'brick-2x1', x: 8, y: 0 });
    expect(checkCar(car)).toEqual(fails([], ['disconnected']));
  });

  it('does not count touching corners', () => {
    const car = plus({ id: 'brick-2x1', x: 8, y: 3 });
    expect(checkCar(car)).toEqual(fails([], ['disconnected']));
  });

  it('reports an overlap', () => {
    expect(checkCar(plus({ id: 'brick-2x1', x: 2, y: 1 }))).toEqual(fails([], ['overlap']));
  });

  it.each([
    { id: 'brick-2x1', x: 0, y: -1 },
    { id: 'brick-2x1', x: 11, y: 1 },
    { id: 'brick-2x1', x: 2.5, y: 2 },
    { id: 'brick-2x1', x: Number.NaN, y: 1 },
  ] as const)('reports $x,$y as out of bounds', (part) => {
    const check = checkCar(plus(part));
    expect(check.ok).toBe(false);
    expect(check).toMatchObject({ missing: [] });
    expect((check as { problems: string[] }).problems).toContain('out-of-bounds');
  });

  it('reports only out-of-bounds for a connected part past the grid edge', () => {
    // A row of bricks running right from the battery: the last one covers cells 12 and 13.
    const car = plus(
      { id: 'brick-2x1', x: 8, y: 2 },
      { id: 'brick-2x1', x: 10, y: 2 },
      { id: 'brick-2x1', x: 12, y: 2 },
    );
    expect(checkCar(car)).toEqual(fails([], ['out-of-bounds']));
  });

  it.each(['rocket', 'toString', '__proto__'])('reports the unknown part %s', (id) => {
    const car = plus({ id, x: 0, y: 5 } as unknown as BlueprintPart);
    expect(checkCar(car)).toEqual(fails([], ['unknown-part']));
  });

  it('reports problems and missing kinds independently', () => {
    const parts = [...without('seat').parts, { id: 'brick-2x1', x: 2, y: 1 } as const];
    expect(checkCar({ parts })).toEqual(fails(['seat'], ['overlap']));
  });

  it('does not depend on the order of the parts', () => {
    expect(checkCar({ parts: [...REF.parts].reverse() })).toEqual({ ok: true });
  });

  it('does not change its input', () => {
    const car = structuredClone(REF);
    Object.freeze(car.parts);
    car.parts.forEach(Object.freeze);
    checkCar(car);
    expect(car).toEqual(REF);
  });
});
