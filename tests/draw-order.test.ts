/** R18: a car looks the same however it was put together. */
import { expect, test } from 'vitest';
import { drawOrder } from '../src/render/draw-order';
import type { BlueprintPart } from '../src/sim/geometry';
import { REF } from './cars';

const drawn = (parts: readonly BlueprintPart[]) => drawOrder({ parts }).map((index) => parts[index]!);

test('draw order: row by row from the bottom, from left to right, then the wheels', () => {
  const parts: BlueprintPart[] = [
    { id: 'wheel-t3', x: 6, y: 1 },
    { id: 'motor-t1', x: 2, y: 3 },
    { id: 'wheel-small', x: 2, y: 0 },
    { id: 'brick-2x1', x: 4, y: 2 },
    { id: 'seat', x: 3, y: 0 },
    { id: 'brick-2x1', x: 2, y: 2 },
  ];
  expect(drawOrder({ parts })).toEqual([4, 5, 3, 1, 2, 0]);
});

test('draw order: the order of placing makes no difference, and the blueprint keeps its own', () => {
  const parts = [...REF.parts];
  const before = JSON.stringify(parts);
  const order = drawn(parts);
  expect(JSON.stringify(parts)).toBe(before);
  expect(order).toHaveLength(parts.length);
  expect(new Set(order)).toEqual(new Set(parts));
  for (let turn = 1; turn < parts.length; turn++) {
    const other = [...parts.slice(turn), ...parts.slice(0, turn)];
    expect(drawn(other)).toEqual(order);
    expect(drawn(other.reverse())).toEqual(order);
  }
});
