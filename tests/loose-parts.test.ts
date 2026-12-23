import { describe, expect, it } from 'vitest';
import type { Blueprint, BlueprintPart } from '../src/sim/geometry';
import { looseParts } from '../src/sim/loose-parts';
import { REF } from './cars';

const car = (...parts: BlueprintPart[]): Blueprint => ({ parts });
const brick = (x: number, y: number): BlueprintPart => ({ id: 'brick-2x1', x, y });
const wheel = (x: number, y: number): BlueprintPart => ({ id: 'wheel-small', x, y });
const seat = (x: number, y: number): BlueprintPart => ({ id: 'seat', x, y });

/** Loose parts as sorted "id x,y" names, so that part order doesn't matter. */
const loose = (blueprint: Blueprint): string[] =>
  looseParts(blueprint)
    .map((i) => blueprint.parts[i]!)
    .map((p) => `${p.id} ${p.x},${p.y}`)
    .sort();

const CUT = car(...REF.parts.filter((p) => !(p.x === 4 && p.y === 1)));

describe('looseParts', () => {
  it('finds none in the starter car or an empty blueprint', () => {
    expect(looseParts(REF)).toEqual([]);
    expect(looseParts(car())).toEqual([]);
  });

  it('marks everything cut off when the middle brick is taken out', () => {
    expect(loose(CUT)).toEqual([
      'battery-small 7,2',
      'brick-2x1 6,1',
      'seat 5,2',
      'wheel-small 7,0',
    ]);
  });

  it('marks a lone wheel, and a wheel touching only a wheel', () => {
    expect(looseParts(car(wheel(0, 0)))).toEqual([0]);
    expect(looseParts(car(wheel(0, 0), wheel(1, 0)))).toEqual([0, 1]);
    expect(looseParts(car(brick(0, 0), wheel(2, 0), wheel(3, 0)))).toEqual([2]);
  });

  it('marks a brick held only by a wheel', () => {
    expect(looseParts(car(brick(0, 0), wheel(2, 0), brick(3, 0)))).toEqual([2]);
  });

  it('keeps the group with the most parts, wheels included', () => {
    const blueprint = car(seat(0, 0), brick(5, 5), wheel(7, 5));
    expect(loose(blueprint)).toEqual(['seat 0,0']);
  });

  it('breaks a tie in favour of the seat', () => {
    expect(loose(car(brick(0, 0), seat(5, 5)))).toEqual(['brick-2x1 0,0']);
  });

  it('breaks a tie without a seat by height, then by x', () => {
    expect(loose(car(brick(0, 3), brick(5, 1)))).toEqual(['brick-2x1 0,3']);
    expect(loose(car(brick(5, 1), brick(0, 1)))).toEqual(['brick-2x1 5,1']);
  });

  it('does not depend on the order of the parts', () => {
    for (const blueprint of [CUT, car(brick(5, 1), brick(0, 1), wheel(9, 0))]) {
      expect(loose(car(...[...blueprint.parts].reverse()))).toEqual(loose(blueprint));
    }
  });

  it('does not throw on unknown or malformed parts', () => {
    const odd = [
      { id: 'rocket', x: 0, y: 0 },
      { id: '__proto__', x: 1, y: 0 },
      { id: 'brick-2x1', x: Number.NaN, y: 0 },
    ] as unknown as BlueprintPart[];
    expect(looseParts(car(...odd, brick(3, 3)))).toEqual([]);
  });
});
