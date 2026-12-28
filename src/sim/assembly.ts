import { Box, Circle, Vec2, WeldJoint, WheelJoint, type Body, type World } from 'planck';
import { GRID } from '../data/grid';
import { PHYSICS } from '../data/physics';
import { checkCar } from './check-car';
import { findPart, sharedEdgeMiddle, touches, type Blueprint, type PlacedPart } from './geometry';

/** A blueprint part and what stands for it in the world. */
export interface CarPart extends PlacedPart {
  body: Body;
  /** False once knocked off, for good. */
  attached: boolean;
}

export interface Weld {
  a: CarPart;
  b: CarPart;
  joint: WeldJoint;
}

export interface Axle {
  wheel: CarPart;
  on: CarPart;
  joint: WheelJoint;
}

export interface Rocket {
  part: CarPart;
  /** Points up instead of forward, with its own control. */
  up: boolean;
  thrust_n: number;
  /** Sim steps of burning, at the start and now. */
  full_steps: number;
  fuel_steps: number;
  burning: boolean;
}

export interface Car {
  /** Sorted by y, x, id. */
  parts: CarPart[];
  seat: CarPart;
  welds: Weld[];
  axles: Axle[];
  rockets: Rocket[];
  /** Sums over the attached motors and batteries. */
  motor: { torque_nm: number; topSpeed_rad_s: number; drain_w: number };
  capacity_j: number;
}

export const HEAD = 'head';

// Parts of one car never collide with each other: they all share this negative group.
const CAR_GROUP = -1;

export class InvalidCarError extends Error {}

export function assembleCar(world: World, blueprint: Blueprint): Car {
  const check = checkCar(blueprint);
  if (!check.ok) {
    const what = [
      check.missing.length > 0 ? `missing ${check.missing.join(', ')}` : '',
      check.problems.length > 0 ? `problems ${check.problems.join(', ')}` : '',
    ];
    throw new InvalidCarError(`Invalid car: ${what.filter(Boolean).join('; ')}`);
  }

  // A fixed order, so the order of the blueprint can't change the result.
  const placed = blueprint.parts
    .map(({ id, x, y, up }, index): PlacedPart => ({ part: findPart(id)!, index, x, y, ...(up && { up }) }))
    .sort((a, b) => a.y - b.y || a.x - b.x || a.part.id.localeCompare(b.part.id, 'en'));

  // Metres count from the build's own corner: from the grid's, the car's place on the grid
  // would change the last bits of its positions, and with them the run.
  const corner = {
    x: Math.min(...placed.map((p) => p.x)),
    y: Math.min(...placed.map((p) => p.y)),
  };
  const fromCorner = (p: PlacedPart): PlacedPart => ({
    ...p,
    x: p.x - corner.x,
    y: p.y - corner.y,
  });
  // The car starts at x = 0, with its lowest point just above y = 0.
  const up_m =
    PHYSICS.spawnClearance_m - Math.min(...placed.map((p) => lowestPoint_m(fromCorner(p))));
  const parts = placed.map(
    (p): CarPart => ({ ...p, body: createBody(world, fromCorner(p), up_m), attached: true }),
  );
  const chassis = parts.filter((p) => p.part.kind !== 'wheel');

  const welds: Weld[] = [];
  chassis.forEach((a, i) => {
    for (const b of chassis.slice(i + 1)) {
      if (!touches(a, b)) continue;
      const middle = sharedEdgeMiddle(fromCorner(a), fromCorner(b));
      const anchor = new Vec2(middle.x * GRID.cell_m, middle.y * GRID.cell_m + up_m);
      welds.push({ a, b, joint: world.createJoint(new WeldJoint({}, a.body, b.body, anchor))! });
    }
  });

  const axles = parts
    .filter((p) => p.part.kind === 'wheel')
    .map((wheel): Axle => {
      const on = mountFor(wheel, chassis);
      // Only the wheel that hangs on a spring gets the softer, better damped suspension.
      const { frequency_hz, dampingRatio } = PHYSICS.suspension;
      const soft = on.part.kind === 'spring' ? on.part : null;
      const joint = new WheelJoint(
        {
          frequencyHz: soft ? soft.frequency_hz : frequency_hz,
          dampingRatio: soft ? PHYSICS.springDampingRatio : dampingRatio,
        },
        on.body,
        wheel.body,
        wheel.body.getPosition(),
        new Vec2(0, 1),
      );
      return { wheel, on, joint: world.createJoint(joint)! };
    });

  const rockets = parts.flatMap((p): Rocket[] => {
    if (p.part.kind !== 'rocket') return [];
    const steps = Math.round(p.part.burn_s / PHYSICS.step_s);
    const up = p.up === true;
    const thrust_n = p.part.thrust_n * (up ? PHYSICS.liftFactor : 1);
    return [{ part: p, up, thrust_n, full_steps: steps, fuel_steps: steps, burning: false }];
  });

  const seat = parts.find((p) => p.part.kind === 'seat')!;
  return { parts, seat, welds, axles, rockets, ...drivePower(parts) };
}

/** What the attached motors and batteries give. */
export function drivePower(parts: readonly CarPart[]): Pick<Car, 'motor' | 'capacity_j'> {
  const motor = { torque_nm: 0, topSpeed_rad_s: 0, drain_w: 0 };
  let capacity_j = 0;
  for (const { part, attached } of parts) {
    if (!attached) continue;
    if (part.kind === 'motor') {
      motor.torque_nm += part.torque_nm;
      motor.topSpeed_rad_s = Math.max(motor.topSpeed_rad_s, part.topSpeed_rad_s);
      motor.drain_w += part.drain_w;
    }
    if (part.kind === 'battery') capacity_j += part.capacity_j;
  }
  return { motor, capacity_j };
}

function lowestPoint_m({ part, y }: PlacedPart): number {
  return part.kind === 'wheel' ? (y + part.h / 2) * GRID.cell_m - part.radius_m : y * GRID.cell_m;
}

/** The part a wheel hangs on: above, then beside, then below; then a spring, then the lower x. */
function mountFor(wheel: CarPart, chassis: readonly CarPart[]): CarPart {
  const side = (p: CarPart) => (p.y >= wheel.y + wheel.part.h ? 0 : p.y + p.part.h > wheel.y ? 1 : 2);
  const sprung = (p: CarPart) => (p.part.kind === 'spring' ? 0 : 1);
  return chassis
    .filter((p) => touches(wheel, p))
    .sort((a, b) => side(a) - side(b) || sprung(a) - sprung(b) || a.x - b.x)[0]!;
}

function createBody(world: World, placed: PlacedPart, up_m: number): Body {
  const { part, x, y } = placed;
  const cell = GRID.cell_m;
  const body = world.createBody({
    type: 'dynamic',
    position: new Vec2((x + part.w / 2) * cell, (y + part.h / 2) * cell + up_m),
  });

  // Density is chosen so that the body weighs what the part table says.
  const shared = { filterGroupIndex: CAR_GROUP, friction: PHYSICS.friction.body };
  if (part.kind === 'wheel') {
    body.createFixture(new Circle(part.radius_m), {
      ...shared,
      friction: PHYSICS.friction.wheel,
      density: part.mass_kg / (Math.PI * part.radius_m ** 2),
    });
    return body;
  }

  const density = part.mass_kg / (part.w * part.h * cell * cell);
  if (part.kind === 'seat') {
    body.createFixture(new Box(cell / 2, cell / 2, new Vec2(0, -cell / 2)), { ...shared, density });
    body.createFixture(new Box(cell / 2, cell / 2, new Vec2(0, cell / 2)), {
      ...shared,
      density,
      userData: HEAD,
    });
    return body;
  }
  body.createFixture(new Box((part.w * cell) / 2, (part.h * cell) / 2), { ...shared, density });
  return body;
}
