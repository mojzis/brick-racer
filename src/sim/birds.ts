/**
 * The birds of a track. They swoop on a fixed path over their own piece of it, a function of the
 * steps and the ride's seed only. They are no bodies in the world: ground, landings and hits of the
 * track know nothing of them.
 */
import { Vec2 } from 'planck';
import { GRID } from '../data/grid';
import { PHYSICS } from '../data/physics';
import type { Bird, Track } from '../data/tracks';
import type { Car, CarPart } from './assembly';
import { shove } from './forces';
import { seededRandom } from './random';
import { groundAt, type Point } from './terrain';

/** Keeps the birds' random numbers apart from those of the bumps and the features. */
const BIRD_STREAM = 0x51ed270b;

/** A bird shoves the car by these, but never knocks them off. */
const VITAL = new Set(['motor', 'battery']);

export interface BirdView {
  x_m: number;
  y_m: number;
  /** Flies to the left. */
  left: boolean;
  /** It has hit the car and flies away; it does nothing any more. */
  scared: boolean;
}

export interface Flock {
  /** One step on; also while a crash plays on. */
  fly(): void;
  /** Every bird that has reached the car shoves it, once. The hits are for the breaking rule. */
  hit(car: Car): { part: CarPart; impulse_ns: number }[];
  view(): BirdView[];
}

interface Flyer {
  bird: Bird;
  /** Where on its path it starts, as an angle. */
  from_rad: number;
  at: BirdView;
  vx: number;
  vy: number;
}

export function createFlock(track: Track): Flock {
  const random = seededRandom(track.bumps.seed ^ BIRD_STREAM);
  // The hand-made points: over the bumps a bird would tremble.
  const land: Point[] = track.points.map(([x, y]) => ({ x, y }));
  const dt = PHYSICS.step_s;
  let steps = 0;

  /** Out and back over its range: low in the middle, high at both ends. */
  function place({ bird, from_rad }: Pick<Flyer, 'bird' | 'from_rad'>, time_s: number) {
    const turn = from_rad + (time_s / bird.period_s) * 2 * Math.PI;
    const x_m = bird.x_m + bird.range_m * Math.sin(turn);
    const up_m = bird.low_m + (bird.high_m - bird.low_m) * Math.sin(turn) ** 2;
    return { x_m, y_m: groundAt(land, x_m) + up_m, left: Math.cos(turn) < 0 };
  }

  const flyers = (track.birds ?? []).map((bird): Flyer => {
    const from_rad = random() * 2 * Math.PI;
    return { bird, from_rad, at: { ...place({ bird, from_rad }, 0), scared: false }, vx: 0, vy: 0 };
  });

  return {
    fly() {
      steps++;
      for (const flyer of flyers) {
        const { at } = flyer;
        if (at.scared) {
          flyer.at = { ...at, x_m: at.x_m + flyer.vx * dt, y_m: at.y_m + flyer.vy * dt };
          continue;
        }
        const next = place(flyer, steps * dt);
        flyer.vx = (next.x_m - at.x_m) / dt;
        flyer.vy = (next.y_m - at.y_m) / dt;
        flyer.at = { ...next, scared: false };
      }
    },

    hit(car) {
      const hits: { part: CarPart; impulse_ns: number }[] = [];
      for (const flyer of flyers) {
        const { x_m, y_m, scared } = flyer.at;
        if (scared) continue;
        const middle = new Vec2(x_m, y_m);
        const part = nearestPart(car, middle);
        if (!part) continue;
        const own = part.body.getLinearVelocityFromWorldPoint(middle);
        const push = new Vec2(flyer.vx - own.x, flyer.vy - own.y).mul(PHYSICS.bird.mass_kg);
        shove(car, push, middle);
        // Losing one of these would end the run: a bird is a nuisance, not the end.
        if (!VITAL.has(part.part.kind)) hits.push({ part, impulse_ns: push.length() });
        flyer.at = { ...flyer.at, left: own.x < flyer.vx, scared: true };
        const { away_m_s } = PHYSICS.bird;
        flyer.vx = flyer.at.left ? -away_m_s.x : away_m_s.x;
        flyer.vy = away_m_s.y;
      }
      return hits;
    },

    view: () => flyers.map(({ at }) => ({ ...at })),
  };
}

/** The attached part that the bird touches, the nearest if there are several. */
function nearestPart(car: Car, middle: Vec2): CarPart | null {
  let least_m: number = PHYSICS.bird.radius_m;
  let nearest: CarPart | null = null;
  for (const placed of car.parts) {
    if (!placed.attached) continue;
    const distance_m = distanceTo(placed, middle);
    if (distance_m >= least_m) continue;
    least_m = distance_m;
    nearest = placed;
  }
  return nearest;
}

/** From a point to the edge of a part; 0 inside it. */
function distanceTo({ part, body }: CarPart, point: Vec2): number {
  const { x, y } = body.getLocalPoint(point);
  if (part.kind === 'wheel') return Math.max(0, Math.hypot(x, y) - part.radius_m);
  const beside = Math.max(0, Math.abs(x) - (part.w * GRID.cell_m) / 2);
  const above = Math.max(0, Math.abs(y) - (part.h * GRID.cell_m) / 2);
  return Math.hypot(beside, above);
}
