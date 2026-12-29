/** What the car does to itself each step: wheels, tilt, wings and rockets. */
import { Vec2 } from 'planck';
import { PHYSICS } from '../data/physics';
import type { Car, CarPart } from './assembly';

/** The parts still on the car that tilt, wings and rockets act on. */
const chassisOf = (car: Car): CarPart[] =>
  car.parts.filter((p) => p.attached && p.part.kind !== 'wheel');

/** Motor, brake or drag, shared evenly by the wheels still on the car. */
export function applyWheels(car: Car, brake: boolean, driving: boolean, empty: boolean): void {
  let torque_nm = 0;
  // Forward is clockwise, so negative.
  let speed_rad_s = 0;
  if (brake) {
    torque_nm = PHYSICS.brakeTorque_nm;
  } else if (driving) {
    torque_nm = car.motor.torque_nm;
    speed_rad_s = -car.motor.topSpeed_rad_s;
  } else if (empty) {
    torque_nm = PHYSICS.emptyDragTorque_nm;
  }
  const axles = car.axles.filter((a) => a.wheel.attached);
  for (const { joint } of axles) {
    joint.enableMotor(torque_nm > 0);
    joint.setMotorSpeed(speed_rad_s);
    joint.setMaxMotorTorque(torque_nm / axles.length);
  }
}

/** Spread over all non-wheel parts, so the welds don't have to carry it. */
function applyTorque(chassis: readonly CarPart[], torque_nm: number): void {
  for (const { body } of chassis) body.applyTorque(torque_nm / chassis.length, true);
}

export function applyTilt(car: Car, tilt: -1 | 0 | 1, airborne: boolean): void {
  if (tilt === 0) return;
  const torque_nm = airborne ? PHYSICS.airTiltTorque_nm : PHYSICS.tiltTorque_nm;
  applyTorque(chassisOf(car), tilt * torque_nm);
}

/** Wings resist the car's rotation; several add up. */
export function applyWings(car: Car): void {
  let damping_nms = 0;
  for (const { part, attached } of car.parts) {
    if (attached && part.kind === 'wing') damping_nms += part.damping_nms;
  }
  if (damping_nms === 0) return;
  const chassis = chassisOf(car);
  // A small wreck must not be damped past standing still within one step.
  const centre = centreOfMass(chassis);
  let inertia = 0;
  for (const { body } of chassis) {
    const away = Vec2.distanceSquared(body.getPosition(), centre);
    inertia += body.getInertia() + body.getMass() * away;
  }
  const most = inertia / PHYSICS.step_s;
  applyTorque(chassis, -Math.min(damping_nms, most) * car.seat.body.getAngularVelocity());
}

function centreOfMass(parts: readonly CarPart[]): Vec2 {
  const sum = new Vec2(0, 0);
  let mass_kg = 0;
  for (const { body } of parts) {
    sum.addMul(body.getMass(), body.getPosition());
    mass_kg += body.getMass();
  }
  return sum.mul(1 / mass_kg);
}

/**
 * Burns one step of every rocket that is held, on the car and has fuel. The push goes the way the
 * seat points, or up from it, shared by mass: it neither turns the car nor loads the welds.
 */
export function applyRockets(car: Car, held: { forward: boolean; up: boolean }): void {
  let forward_n = 0;
  let up_n = 0;
  for (const rocket of car.rockets) {
    const on = rocket.up ? held.up : held.forward;
    rocket.burning = on && rocket.part.attached && rocket.fuel_steps > 0;
    if (!rocket.burning) continue;
    rocket.fuel_steps--;
    if (rocket.up) up_n += rocket.thrust_n;
    else forward_n += rocket.thrust_n;
  }
  if (forward_n === 0 && up_n === 0) return;
  const chassis = chassisOf(car);
  const mass_kg = chassis.reduce((sum, p) => sum + p.body.getMass(), 0);
  const angle = car.seat.body.getAngle();
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  for (const { body } of chassis) {
    const share = body.getMass() / mass_kg;
    body.applyForceToCenter(
      new Vec2(share * (forward_n * cos - up_n * sin), share * (forward_n * sin + up_n * cos)),
      true,
    );
  }
}

/** A push on the whole car at a point: it moves and turns as one piece, so no weld is loaded. */
export function shove(car: Car, impulse_ns: Vec2, at: Vec2): void {
  const parts = car.parts.filter((p) => p.attached);
  const centre = centreOfMass(parts);
  let mass_kg = 0;
  let inertia = 0;
  for (const { body } of parts) {
    mass_kg += body.getMass();
    inertia += body.getInertia() + body.getMass() * Vec2.distanceSquared(body.getPosition(), centre);
  }
  const arm = Vec2.sub(at, centre);
  const spin = (arm.x * impulse_ns.y - arm.y * impulse_ns.x) / inertia;
  for (const { body } of parts) {
    const { x, y } = Vec2.sub(body.getPosition(), centre);
    const v = body.getLinearVelocity();
    body.setLinearVelocity(
      new Vec2(v.x + impulse_ns.x / mass_kg - spin * y, v.y + impulse_ns.y / mass_kg + spin * x),
    );
    body.setAngularVelocity(body.getAngularVelocity() + spin);
  }
}
