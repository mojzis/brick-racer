import { Chain, Edge, Vec2, World, type Body } from 'planck';
import type { PartId } from '../data/parts';
import { PHYSICS } from '../data/physics';
import type { Track } from '../data/tracks';
import { assembleCar, HEAD, type Car } from './assembly';
import type { Blueprint } from './geometry';
import { isStalled, runEnd, startStall, stepStall, type RunEnd } from './run-end';
import { land, NO_STUNTS, stepStunts } from './stunts';
import { buildGround } from './terrain';

/** Tags the wall behind the start: it stops a car, but is not the ground. */
const WALL = 'wall';

export interface Controls {
  gas: boolean;
  brake: boolean;
  /** 1 = nose up. */
  tilt: -1 | 0 | 1;
}

export interface SimResult {
  distance_m: number;
  /** Null unless finished. */
  time_s: number | null;
  finished: boolean;
  airtime_s: number;
  flips: number;
  end: RunEnd;
}

export interface PartView {
  id: PartId;
  /** Place of the part in the blueprint. */
  index: number;
  /** Centre of the part. */
  x_m: number;
  y_m: number;
  angle_rad: number;
}

export interface RaceView {
  parts: readonly PartView[];
  /** Of the seat; 0 = level, positive = nose up. */
  angle_rad: number;
  distance_m: number;
  speed_m_s: number;
  /** Charge left, 0 to 1. */
  battery: number;
  time_s: number;
}

export interface Race {
  step(controls: Controls): void;
  /** Ends a running race with `quit`; does nothing after an end. */
  quit(): void;
  /** Null while running. */
  readonly result: SimResult | null;
  view(): RaceView;
}

export function createRace({ blueprint, track }: { blueprint: Blueprint; track: Track }): Race {
  // Bodies never sleep: a sleeping car would not wake for its motor.
  const world = new World({ gravity: new Vec2(0, -PHYSICS.gravity_m_s2), allowSleep: false });
  addGround(world, track);
  const car = assembleCar(world, blueprint);

  const dt = PHYSICS.step_s;
  const start_x = car.seat.body.getPosition().x;
  let charge_j = car.capacity_j;
  let steps = 0;
  let rest_s = 0;
  let stall = startStall(start_x);
  let distance_m = 0;
  let stunts = NO_STUNTS;
  let result: SimResult | null = null;

  function step(controls: Controls): void {
    if (result) return;

    const driving = controls.gas && !controls.brake && charge_j > 0;
    applyWheels(car, controls.brake, driving, charge_j <= 0);
    applyTilt(car, controls.tilt, isAirborne(car));
    const drain_w = PHYSICS.idleDrain_w + (driving ? car.motor.drain_w : 0);
    charge_j = Math.max(0, charge_j - drain_w * dt);

    world.step(dt, PHYSICS.velocityIterations, PHYSICS.positionIterations);
    steps++;

    const { x } = car.seat.body.getPosition();
    const progress = x - start_x;
    distance_m = Math.max(distance_m, Math.min(progress, track.length_m));
    const stopped = charge_j <= 0 && speed() < PHYSICS.rest.speed_m_s;
    rest_s = stopped ? rest_s + dt : 0;
    stall = stepStall(stall, { x_m: x, empty: charge_j <= 0, dt_s: dt });

    const headOnGround = car.parts.some((p) => isTouching(p.body, HEAD));
    const end = runEnd({
      headOnGround,
      atFinish: progress >= track.length_m,
      stopped: rest_s >= PHYSICS.rest.duration_s || isStalled(stall),
      atRunCap: steps * dt >= PHYSICS.runCap_s,
    });
    stunts = stepStunts(stunts, {
      airborne: isAirborne(car),
      angle_rad: car.seat.body.getAngle(),
      dt_s: dt,
      headHit: headOnGround,
    });
    if (!end) return;

    if (end === 'finish') stunts = land(stunts);
    conclude(end);
  }

  function quit(): void {
    // The airborne stretch in progress never landed, so it doesn't count.
    if (!result) conclude('quit');
  }

  function conclude(end: RunEnd): void {
    const finished = end === 'finish';
    result = {
      distance_m,
      time_s: finished ? steps * dt : null,
      finished,
      airtime_s: stunts.airtime_s,
      flips: stunts.flips,
      end,
    };
  }

  function speed(): number {
    return car.seat.body.getLinearVelocity().length();
  }

  function view(): RaceView {
    return {
      parts: car.parts.map(({ part, index, body }) => {
        const { x, y } = body.getPosition();
        return { id: part.id, index, x_m: x, y_m: y, angle_rad: body.getAngle() };
      }),
      angle_rad: car.seat.body.getAngle(),
      distance_m,
      speed_m_s: speed(),
      battery: charge_j / car.capacity_j,
      time_s: steps * dt,
    };
  }

  return {
    step,
    quit,
    get result() {
      return result && { ...result };
    },
    view,
  };
}

function addGround(world: World, track: Track): void {
  const ground = world.createBody();
  const points = buildGround(track).map(({ x, y }) => new Vec2(x, y));
  const friction = PHYSICS.friction.ground;
  ground.createFixture(new Chain(points, false), { friction });
  const foot = points[0]!;
  const top = new Vec2(foot.x, foot.y + track.wall_height_m);
  ground.createFixture(new Edge(foot, top), { friction, userData: WALL });
}

/** Motor, brake or drag, shared evenly by the wheels. */
function applyWheels(car: Car, brake: boolean, driving: boolean, empty: boolean): void {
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
  for (const { joint } of car.axles) {
    joint.enableMotor(torque_nm > 0);
    joint.setMotorSpeed(speed_rad_s);
    joint.setMaxMotorTorque(torque_nm / car.axles.length);
  }
}

/** Spread over all non-wheel parts, so the welds don't have to carry it. */
function applyTilt(car: Car, tilt: Controls['tilt'], airborne: boolean): void {
  if (tilt === 0) return;
  const torque_nm = airborne ? PHYSICS.airTiltTorque_nm : PHYSICS.tiltTorque_nm;
  const chassis = car.parts.filter((p) => p.part.kind !== 'wheel');
  for (const { body } of chassis) {
    body.applyTorque((tilt * torque_nm) / chassis.length, true);
  }
}

/** No part is on the ground; the wall doesn't count. */
function isAirborne(car: Car): boolean {
  return !car.parts.some((p) => isTouching(p.body));
}

/** Whether the body, or only its fixtures tagged `tag`, touches the ground. The wall doesn't count. */
function isTouching(body: Body, tag?: string): boolean {
  for (let edge = body.getContactList(); edge; edge = edge.next) {
    const { contact } = edge;
    if (!contact.isTouching()) continue;
    // Parts of one car never touch, so one of the two is the track.
    const tags = [contact.getFixtureA().getUserData(), contact.getFixtureB().getUserData()];
    if (tags.includes(WALL)) continue;
    if (tag === undefined || tags.includes(tag)) return true;
  }
  return false;
}
