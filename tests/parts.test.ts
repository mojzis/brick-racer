import { describe, expect, it } from 'vitest';
import { GRID } from '../src/data/grid';
import { PARTS, STARTER_INVENTORY } from '../src/data/parts';

const IDS = [
  'battery-small', 'brick-2x1', 'motor-small', 'motor-t1', 'seat', 'wheel-small', 'wheel-t1',
];

describe('part table', () => {
  it('has the seven parts, each under its own unique id', () => {
    expect(Object.keys(PARTS).sort()).toEqual(IDS);
    expect(Object.values(PARTS).map((part) => part.id).sort()).toEqual(IDS);
  });

  it('gives every part a positive size and mass', () => {
    for (const part of Object.values(PARTS)) {
      expect(part.w, part.id).toBeGreaterThan(0);
      expect(part.h, part.id).toBeGreaterThan(0);
      expect(part.mass_kg, part.id).toBeGreaterThan(0);
    }
  });

  it('has a 2x1 brick, a 1x2 seat and 1x1 everything else', () => {
    const size = Object.fromEntries(Object.values(PARTS).map((p) => [p.id, `${p.w}x${p.h}`]));
    expect(size).toEqual({
      'brick-2x1': '2x1',
      seat: '1x2',
      'wheel-small': '1x1',
      'wheel-t1': '1x1',
      'motor-small': '1x1',
      'motor-t1': '1x1',
      'battery-small': '1x1',
    });
  });

  it('starts a new game with exactly the R1 parts', () => {
    expect(STARTER_INVENTORY).toEqual({
      'brick-2x1': 6,
      'wheel-small': 2,
      'motor-small': 1,
      'battery-small': 1,
      seat: 1,
    });
  });

  it('builds on a 12 x 8 grid of 0.5 m cells', () => {
    expect(GRID).toEqual({ width: 12, height: 8, cell_m: 0.5 });
  });
});
