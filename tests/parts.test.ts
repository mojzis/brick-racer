import { describe, expect, it } from 'vitest';
import { GRID } from '../src/data/grid';
import { PARTS, STARTER_INVENTORY } from '../src/data/parts';

const IDS = [
  'battery-small',
  'battery-t1',
  'battery-t2',
  'battery-t3',
  'brick-2x1',
  'bumper-t1',
  'bumper-t2',
  'bumper-t3',
  'motor-small',
  'motor-t1',
  'motor-t2',
  'motor-t3',
  'rocket-t1',
  'rocket-t2',
  'rocket-t3',
  'seat',
  'spring-t1',
  'spring-t2',
  'spring-t3',
  'wheel-small',
  'wheel-t1',
  'wheel-t2',
  'wheel-t3',
  'wing-t1',
  'wing-t2',
  'wing-t3',
];

describe('part table', () => {
  it('has the 26 parts, each under its own unique id', () => {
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

  it('has a 2x1 brick, a 1x2 seat, taller bumpers and 1x1 everything else', () => {
    const size = Object.fromEntries(Object.values(PARTS).map((p) => [p.id, `${p.w}x${p.h}`]));
    const bigger: Record<string, string> = {
      'brick-2x1': '2x1',
      seat: '1x2',
      'bumper-t2': '1x2',
      'bumper-t3': '1x3',
    };
    expect(size).toEqual(Object.fromEntries(IDS.map((id) => [id, bigger[id] ?? '1x1'])));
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

  it('builds on a 24 x 12 grid of 0.5 m cells', () => {
    expect(GRID).toEqual({ width: 24, height: 12, cell_m: 0.5 });
  });
});
