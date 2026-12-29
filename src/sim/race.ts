import { Chain, Edge, Vec2, World, type Body } from 'planck';
import type { PartId } from '../data/parts';
import { PHYSICS } from '../data/physics';
import { gravityOf, type Track } from '../data/tracks';
import { assembleCar, HEAD, type Car } from './assembly';
import { createFlock, type BirdView } from './birds';
import { watchHits } from './breaking';
import { applyRockets, applyTilt, applyWheels, applyWings } from './forces';
import type { Blueprint } from './geometry';
import { isCaught, isStalled, playsOn, runEnd, startStall, stepStall, type RunEnd } from './run-end';
import { land, NO_STUNTS, stepStunts } from './stunts';
import { hasTippedBack, levelAt } from './tip';
import { buildGround, inGap, ledgesOf, type Point } from './terrain';

/** Tags the wall behind the start and the sides of the gaps: they stop a car, but are not the ground. */
const WALL = 'wall';
/** The sides of a gap reach this far below the lowest ground: deeper than a car falls while it is shown. */
const GAP_DEPTH_M = 60;

export interface Controls {
  gas: boolean;
  brake: boolean;
  /** 1 = nose up. */
  tilt: -1 | 0 | 1;
  /** The rockets that point forward. */
  rocket?: boolean;
  /** The rockets that point up. */
  lift?: boolean;
}

export interface SimResult {
  distance_m: number;
  /** Null unless finished. */
  time_s: number | null;
  finished: boolean;
  airtime_s: number;
  flips: number;
  end: RunEnd;
  /** Only with an end of `head`, and only if the car went over backwards. */
  tippedBack?: boolean;
}

export interface PartView {
  id: PartId;
  /** Place of the part in the blueprint. */
  index: number;
  /** Centre of the part. */
  x_m: number;
  y_m: number;
  angle_rad: number;
  /** False once knocked off. */
  attached: boolean;
  /** A rocket that pushed in the last step. */
  burning: boolean;
  /** A rocket that points up. */
  up?: true;
}

/** Fuel left in the rockets still on the car, 0 to 1. */
export interface Fuel {
  fuel: number;
  burning: boolean;
}

export interface RaceView {
  parts: readonly PartView[];
  /** Of the seat; 0 = level, positive = nose up. */
  angle_rad: number;
  distance_m: number;
  speed_m_s: number;
  /** Charge left, 0 to 1. */
  battery: number;
  /** Of the rockets that point forward; null without one. */
  rocket: Fuel | null;
  /** Of the rockets that point up; null without one. */
  lift: Fuel | null;
  /** Only on a track with birds. */
  birds?: readonly BirdView[];
  time_s: number;
}

export interface Race {
  step(controls: Controls): void;
  /**
   * The crash or the fall playing on after an end of `head` or `fall`: one step with no controls.
   * Parts still break off and fall; result, distance, time, battery, fuel and stunts stay.
   */
  coast(): void;
  /** Ends a running race with `quit`; does nothing after an end. */
  quit(): void;
  /** Null while running. */
  readonly result: SimResult | null;
  view(): RaceView;
}

export function createRace({ blueprint, track }: { blueprint: Blueprint; track: Track }): Race {
  // Bodies never sleep: a sleeping car would not wake for its motor.
  const world = new World({ gravity: new Vec2(0, -gravityOf(track)), allowSleep: false });
  const ground = buildGround(track);
  addGround(world, ground, track.wall_height_m);
  const hasGaps = ground.some((p) => p.gap);
  /** A seat below this has fallen into a gap; nothing to fall into without one. */
  const abyss_m = hasGaps ? lowestOf(ground) - PHYSICS.fallDepth_m : -Infinity;
  const car = assembleCar(world, blueprint);
  const hits = watchHits(world, car);
  const flock = createFlock(track);

  const dt = PHYSICS.step_s;
  const start_x = car.seat.body.getPosition().x;
  const full_j = car.capacity_j;
  let charge_j = full_j;
  let steps = 0;
  let rest_s = 0;
  let stall = startStall(start_x);
  let caught = startStall(start_x);
  let distance_m = 0;
  let stunts = NO_STUNTS;
  let level_rad = 0;
  let result: SimResult | null = null;
  /** Battery and fuel as they were when the run ended. */
  let atEnd: Pick<RaceView, 'battery' | 'rocket' | 'lift'> | null = null;

  function step(controls: Controls): void {
    if (result) return;

    const broken = cannotDrive(car);
    const empty = broken || charge_j <= 0;
    const driving = controls.gas && !controls.brake && !empty;
    applyWheels(car, controls.brake, driving, empty);
    // A wreck can't be steered: held tilt would tumble it for coins until the cap.
    if (!broken) applyTilt(car, controls.tilt, isAirborne(car));
    applyWings(car);
    applyRockets(car, { forward: controls.rocket ?? false, up: controls.lift ?? false });
    const drain_w = PHYSICS.idleDrain_w + (driving ? car.motor.drain_w : 0);
    charge_j = Math.max(0, charge_j - drain_w * dt);
    flock.fly();
    for (const { part, impulse_ns } of flock.hit(car)) hits.add(part, impulse_ns);

    world.step(dt, PHYSICS.velocityIterations, PHYSICS.positionIterations);
    steps++;
    breakOffHit();

    const { x, y } = car.seat.body.getPosition();
    const progress = x - start_x;
    distance_m = Math.max(distance_m, Math.min(progress, track.length_m));
    // A burning rocket still moves the car; fuel that is left unburnt does not.
    const pushed = car.rockets.some((r) => r.burning);
    const dead = (cannotDrive(car) || charge_j <= 0) && !pushed;
    const stopped = dead && speed() < PHYSICS.rest.speed_m_s;
    rest_s = stopped ? rest_s + dt : 0;
    stall = stepStall(stall, { x_m: x, stuck: dead, dt_s: dt });
    caught = stepStall(caught, { x_m: x, stuck: hasGaps && isDownInGap(car, ground), dt_s: dt });

    level_rad = levelAt(level_rad, car.seat.body.getAngle());
    const headOnGround = isTouching(car.seat.body, HEAD);
    const end = runEnd({
      headOnGround,
      fallen: y < abyss_m || isCaught(caught),
      atFinish: progress >= track.length_m,
      stopped: rest_s >= PHYSICS.rest.duration_s || isStalled(stall),
      broken: cannotDrive(car),
      empty: charge_j <= 0,
      // A rocket may still turn the car round; one that has is on its way up again.
      rolledBack:
        distance_m - progress > PHYSICS.rollBack_m && !pushed && car.seat.body.getLinearVelocity().x <= 0,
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

  /** A lost battery takes its share of the remaining charge along. */
  function breakOffHit(): void {
    const before_j = car.capacity_j;
    if (hits.breakOffHit() && before_j > 0) charge_j *= car.capacity_j / before_j;
  }

  function coast(): void {
    if (!playsOn(result?.end)) return;
    const empty = cannotDrive(car) || charge_j <= 0;
    applyWheels(car, false, false, empty);
    applyWings(car);
    applyRockets(car, { forward: false, up: false });
    flock.fly();
    world.step(dt, PHYSICS.velocityIterations, PHYSICS.positionIterations);
    breakOffHit();
  }

  function quit(): void {
    // The airborne stretch in progress never landed, so it doesn't count.
    if (!result) conclude('quit');
  }

  function conclude(end: RunEnd): void {
    for (const rocket of car.rockets) rocket.burning = false;
    atEnd = { battery: battery(), rocket: fuelOf(false), lift: fuelOf(true) };
    const finished = end === 'finish';
    result = {
      distance_m,
      time_s: finished ? steps * dt : null,
      finished,
      airtime_s: stunts.airtime_s,
      flips: stunts.flips,
      end,
      ...(end === 'head' && hasTippedBack(level_rad, car.seat.body.getAngle()) && { tippedBack: true }),
    };
  }

  function speed(): number {
    return car.seat.body.getLinearVelocity().length();
  }

  const battery = () => (full_j > 0 ? charge_j / full_j : 0);

  function fuelOf(up: boolean): Fuel | null {
    const rockets = car.rockets.filter((r) => r.up === up);
    if (rockets.length === 0) return null;
    let fuel = 0;
    let full = 0;
    for (const rocket of rockets) {
      full += rocket.full_steps;
      if (rocket.part.attached) fuel += rocket.fuel_steps;
    }
    return { fuel: fuel / full, burning: rockets.some((r) => r.burning) };
  }

  function view(): RaceView {
    const burning = new Set(car.rockets.filter((r) => r.burning).map((r) => r.part));
    return {
      parts: car.parts.map((p) => {
        const { x, y } = p.body.getPosition();
        return {
          id: p.part.id,
          index: p.index,
          x_m: x,
          y_m: y,
          angle_rad: p.body.getAngle(),
          attached: p.attached,
          burning: burning.has(p),
          ...(p.up && { up: p.up }),
        };
      }),
      angle_rad: car.seat.body.getAngle(),
      distance_m,
      speed_m_s: speed(),
      battery: atEnd?.battery ?? battery(),
      rocket: atEnd ? atEnd.rocket : fuelOf(false),
      lift: atEnd ? atEnd.lift : fuelOf(true),
      ...(track.birds && { birds: flock.view() }),
      time_s: steps * dt,
    };
  }

  return {
    step,
    coast,
    quit,
    get result() {
      return result && { ...result };
    },
    view,
  };
}

const lowestOf = (ground: readonly Point[]) => Math.min(...ground.map((p) => p.y));

/** One chain per ledge, the wall behind the start, and the sides of the gaps. */
function addGround(world: World, ground: readonly Point[], wall_height_m: number): void {
  const body = world.createBody();
  const friction = PHYSICS.friction.ground;
  const ledges = ledgesOf(ground).map((ledge) => ledge.map(({ x, y }) => new Vec2(x, y)));
  for (const ledge of ledges) body.createFixture(new Chain(ledge, false), { friction });
  const foot = ledges[0]![0]!;
  const top = new Vec2(foot.x, foot.y + wall_height_m);
  body.createFixture(new Edge(foot, top), { friction, userData: WALL });

  const bottom_m = lowestOf(ground) - GAP_DEPTH_M;
  ledges.slice(1).forEach((ledge, i) => {
    for (const rim of [ledges[i]!.at(-1)!, ledge[0]!]) {
      // Without friction: no wheel climbs out.
      const side = new Edge(rim, new Vec2(rim.x, bottom_m));
      body.createFixture(side, { friction: 0, userData: WALL });
    }
  });
}

/** No attached motor, battery or wheel: nothing left to drive with. */
function cannotDrive(car: Car): boolean {
  return (['motor', 'battery', 'wheel'] as const).some(
    (kind) => !car.parts.some((p) => p.attached && p.part.kind === kind),
  );
}

/** Any part still on the car; the seat itself often stays above the rims. */
function isDownInGap(car: Car, ground: readonly Point[]): boolean {
  return car.parts.some((p) => {
    const { x, y } = p.body.getPosition();
    return p.attached && inGap(ground, x, y);
  });
}

/** No part of the car is on the ground; the wall and lost parts don't count. */
function isAirborne(car: Car): boolean {
  return !car.parts.some((p) => p.attached && isTouching(p.body));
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
