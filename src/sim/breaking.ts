/** Which parts a hard hit knocks off the car. */
import type { Body, World } from 'planck';
import { PHYSICS } from '../data/physics';
import { drivePower, type Car, type CarPart } from './assembly';

/** Never knocked off by a hit; a wheel or a bumper can still fall with what it hangs on. */
const TOUGH = new Set(['seat', 'wheel', 'bumper']);

/**
 * Sums what the track pushes on each part of the car during a world step. Parts of one car
 * never touch, so every contact is with the track; `add` is for a bird. Call `breakOffHit` after
 * the step: it breaks off what was hit too hard and forgets the sums.
 */
export function watchHits(world: World, car: Car) {
  const partOf = new Map<Body, CarPart>(car.parts.map((p) => [p.body, p]));
  const hits = new Map<CarPart, number>();
  const add = (part: CarPart, impulse_ns: number) =>
    void hits.set(part, (hits.get(part) ?? 0) + impulse_ns);
  world.on('post-solve', (contact, impulse) => {
    // The world is locked here: only collect.
    const points = contact.getManifold().pointCount;
    const { normalImpulses } = impulse;
    let sum_ns = 0;
    for (let i = 0; i < points; i++) sum_ns += normalImpulses[i]!;
    for (const fixture of [contact.getFixtureA(), contact.getFixtureB()]) {
      const part = partOf.get(fixture.getBody());
      if (part) add(part, sum_ns);
    }
  });

  // A spring under load is part of its wheel's suspension: its hits are the wheel's bumps.
  const carrying = new Set(car.axles.map((a) => a.on).filter((p) => p.part.kind === 'spring'));

  const breakOffHit = (): boolean => {
    const broken = new Set<CarPart>();
    for (const [part, sum_ns] of hits) {
      const tough = TOUGH.has(part.part.kind) || carrying.has(part);
      if (part.attached && !tough && sum_ns > PHYSICS.breakImpulse_ns) broken.add(part);
    }
    hits.clear();
    if (broken.size === 0) return false;
    breakOff(world, car, broken);
    return true;
  };
  return { add, breakOffHit };
}

/** Cuts the welds of the hit parts; whatever then no longer reaches the seat is lost. */
function breakOff(world: World, car: Car, hit: ReadonlySet<CarPart>): void {
  car.welds = car.welds.filter(({ a, b, joint }) => {
    if (!hit.has(a) && !hit.has(b)) return true;
    world.destroyJoint(joint);
    return false;
  });

  const kept = new Set([car.seat]);
  // A Set visits entries added while it is being iterated.
  for (const from of kept) {
    for (const { a, b } of car.welds) {
      if (a === from) kept.add(b);
      if (b === from) kept.add(a);
    }
  }
  for (const { wheel, on } of car.axles) if (kept.has(on)) kept.add(wheel);

  for (const part of car.parts) part.attached = kept.has(part);
  // What fell off keeps its joints, but nothing drives it.
  for (const { wheel, joint } of car.axles) if (!wheel.attached) joint.enableMotor(false);
  for (const rocket of car.rockets) if (!rocket.part.attached) rocket.burning = false;
  Object.assign(car, drivePower(car.parts));
}
