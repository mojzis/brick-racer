import { World } from 'planck';
import { describe, expect, it } from 'vitest';
import { assembleCar, type CarPart } from '../src/sim/assembly';
import type { Blueprint } from '../src/sim/geometry';
import { REF, UPGRADED } from './cars';

const name = (p: CarPart) => `${p.part.kind}@${p.x},${p.y}`;
const count = <T>(first: T | null, next: (item: T) => T | null): number => {
  let n = 0;
  for (let item = first; item; item = next(item)) n++;
  return n;
};

describe('assembly', () => {
  const world = new World();
  const car = assembleCar(world, REF);

  it('gives the starter car 8 bodies and 2 wheel joints', () => {
    expect(count(world.getBodyList(), (body) => body.getNext())).toBe(8);
    expect(count(world.getJointList(), (joint) => joint.getNext())).toBe(7);
    expect(car.axles).toHaveLength(2);
  });

  it('welds exactly the 5 touching non-wheel pairs', () => {
    expect(car.welds.map((w) => [name(w.a), name(w.b)].sort().join(' ')).sort()).toEqual([
      'battery@7,2 brick@6,1',
      'brick@2,1 brick@4,1',
      'brick@2,1 motor@3,2',
      'brick@4,1 brick@6,1',
      'brick@4,1 seat@5,2',
    ]);
  });

  it('hangs each wheel on the part above it', () => {
    expect(car.axles.map((a) => `${name(a.wheel)} on ${name(a.on)}`)).toEqual([
      'wheel@2,0 on brick@2,1',
      'wheel@7,0 on brick@6,1',
    ]);
  });

  it('weighs what the part table says', () => {
    // 3 bricks of 3 kg, seat 5, battery 5, motor 18, 2 wheels of 3 kg.
    const total = car.parts.reduce((sum, p) => sum + p.body.getMass(), 0);
    expect(total).toBeCloseTo(43, 6);
  });

  it('keeps each body linked to its blueprint part', () => {
    for (const part of car.parts) expect(REF.parts[part.index]).toMatchObject({ x: part.x, y: part.y });
  });

  it('adds up motors and batteries', () => {
    const car = assembleCar(new World(), {
      parts: [
        ...UPGRADED.parts,
        { id: 'motor-small', x: 8, y: 1 },
        { id: 'battery-small', x: 9, y: 1 },
      ],
    });
    expect(car.motor).toEqual({ torque_nm: 162, topSpeed_rad_s: 30, drain_w: 230 });
    expect(car.capacity_j).toBe(5200);
  });

  it('spawns the wheels just above the ground', () => {
    for (const { wheel } of car.axles) {
      expect(wheel.body.getPosition().y - 0.25).toBeGreaterThanOrEqual(0);
      expect(wheel.body.getPosition().y - 0.25).toBeLessThan(0.05);
    }
  });

  it('throws for an invalid car and names what is missing', () => {
    const car: Blueprint = { parts: [{ id: 'brick-2x1', x: 0, y: 0 }] };
    expect(() => assembleCar(new World(), car)).toThrow(
      'Invalid car: missing seat, wheel, motor, battery',
    );
  });

  it('throws for an invalid car and names the problems', () => {
    const car: Blueprint = { parts: [...REF.parts, { id: 'brick-2x1', x: Number.NaN, y: 0 }] };
    expect(() => assembleCar(new World(), car)).toThrow('problems out-of-bounds');
  });
});
