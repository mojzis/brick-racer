/**
 * The small effects of a race: dust, chips, landing puffs, the camera's dip and confetti. They
 * are read off the views of the sim and never touch it. World metres, y up.
 */
import { PHYSICS } from '../data/physics';
import { findPart } from '../sim/geometry';
import type { PartView, RaceView } from '../sim/race';
import { seededRandom } from '../sim/random';
import type { Point } from '../sim/terrain';
import { toScreen, type Camera } from './camera';
import { groundAt, nearestGround } from './ground-line';
import { PALETTE, tonesOf } from './palette';
import { seatOf } from './race-view';

export const MAX_PARTICLES = 150;
/** Dust alone never takes the room of the rarer ones. */
const MAX_DUST = 80;

/** A wheel this close to the ground stands on it. */
const TOUCH_M = 0.03;
/** Puffs per second and wheel. */
const DUST = { rolling_hz: 10, slipping_hz: 32, slip_m_s: 1, full_m_s: 3 };
const LANDING = { air_s: 0.25, fall_m_s: 1.5, puffs: 14 };
const DIP = { ms: 230, least_m: 0.12, most_m: 0.25, hard_m_s: 6 };
const CONFETTI = 80;

export interface Particle {
  kind: 'dust' | 'puff' | 'chip' | 'confetti';
  x_m: number;
  y_m: number;
  vx: number;
  vy: number;
  size_m: number;
  colour: string;
  /** Of a chip. */
  line: string;
  angle: number;
  spin: number;
  age_s: number;
  life_s: number;
}

export interface Effects {
  /** After every sim step; `gas` is what the step was given. */
  step(view: RaceView, gas: boolean): void;
  /** Throws the confetti, at the top of the flag. */
  celebrate(x_m: number, y_m: number): void;
  /** Time on the screen passes, also while the sim stands still. */
  age(elapsed_s: number): void;
  /** Ends everything at once. */
  clear(): void;
  readonly particles: readonly Particle[];
  /** How far the camera looks below its height. */
  readonly dip_m: number;
}

export function createEffects(
  start: RaceView,
  ground: readonly Point[],
  dustColour: string,
  /** Asked whenever an effect would start. */
  calm: () => boolean = () => false,
): Effects {
  const random = seededRandom(1);
  const spread = (from: number, to: number) => from + (to - from) * random();
  const dt = PHYSICS.step_s;

  let previous = start;
  let particles: Particle[] = [];
  /** Dust due per part, below 1. */
  const due = start.parts.map(() => 0);
  let air_s = 0;
  let fall_m_s = 0;
  let dip: { age_s: number; depth_m: number } | null = null;

  function add(particle: Omit<Particle, 'age_s'>): void {
    if (particle.kind === 'dust' && particles.length >= MAX_DUST) return;
    // The oldest makes room.
    if (particles.length >= MAX_PARTICLES) particles.shift();
    particles.push({ ...particle, age_s: 0 });
  }

  function puff(kind: 'dust' | 'puff', at: Point, vx: number, vy: number, size_m: number): void {
    add({
      kind,
      x_m: at.x + spread(-0.08, 0.08),
      y_m: at.y + size_m * 0.4,
      vx,
      vy,
      size_m,
      colour: dustColour,
      line: dustColour,
      angle: 0,
      spin: 0,
      life_s: kind === 'dust' ? spread(0.3, 0.5) : spread(0.35, 0.55),
    });
  }

  /** The attached wheels on the ground: where they touch it, and how fast they spin on it. */
  function wheelsDown(view: RaceView) {
    const down: { i: number; at: Point; slip_m_s: number; speed_m_s: number; along: Point }[] = [];
    view.parts.forEach((part, i) => {
      const wheel = findPart(part.id)!;
      if (wheel.kind !== 'wheel' || !part.attached) return;
      const r = wheel.radius_m;
      const { distance_m, along } = nearestGround(ground, part.x_m, part.y_m, r + TOUCH_M);
      if (distance_m >= r + TOUCH_M) return;
      const before = previous.parts[i]!;
      const speed_m_s =
        ((part.x_m - before.x_m) * along.x + (part.y_m - before.y_m) * along.y) / dt;
      // The bottom of a wheel that rolls stands still; a positive angle turns it backwards.
      const slip_m_s = Math.abs(speed_m_s + ((part.angle_rad - before.angle_rad) / dt) * r);
      const at = { x: part.x_m + along.y * r, y: part.y_m - along.x * r };
      down.push({ i, at, slip_m_s, speed_m_s, along });
    });
    return down;
  }

  function breakOff(part: PartView, before: PartView): void {
    const { light, base, shade, line } = tonesOf(findPart(part.id)!);
    const colours = [base, light, shade];
    const [vx, vy] = [(part.x_m - before.x_m) / dt, (part.y_m - before.y_m) / dt];
    const count = 3 + Math.floor(random() * 4);
    for (let i = 0; i < count; i++) {
      add({
        kind: 'chip',
        x_m: part.x_m + spread(-0.2, 0.2),
        y_m: part.y_m + spread(-0.1, 0.2),
        vx: vx * 0.5 + spread(-3, 3),
        vy: Math.max(0, vy * 0.5) + spread(2, 5.5),
        size_m: spread(0.14, 0.22),
        colour: colours[i % colours.length]!,
        line,
        angle: spread(0, Math.PI),
        spin: spread(-14, 14),
        life_s: spread(0.6, 0.95),
      });
    }
  }

  return {
    step(view, gas) {
      const quiet = calm();
      const down = wheelsDown(view);
      const driving =
        gas &&
        view.battery > 0 &&
        view.parts.some((p) => p.attached && findPart(p.id)!.kind === 'motor');

      if (driving && !quiet) {
        for (const { i, at, slip_m_s, speed_m_s, along } of down) {
          const slipping = slip_m_s > DUST.slip_m_s;
          const rolling_hz = DUST.rolling_hz * Math.min(1, Math.abs(speed_m_s) / DUST.full_m_s);
          due[i]! += (slipping ? DUST.slipping_hz : rolling_hz) * dt;
          if (due[i]! < 1) continue;
          due[i]! -= 1;
          // Thrown back along the ground, farther by a wheel that spins.
          const back = slipping ? spread(-3.5, -1.5) : spread(-1, -0.2);
          const up = slipping ? spread(0.6, 2) : spread(0.3, 0.9);
          const size = slipping ? spread(0.2, 0.34) : spread(0.13, 0.22);
          puff('dust', at, along.x * back, along.y * back + up, size);
        }
      }

      const fall_now = (seatOf(previous).y_m - seatOf(view).y_m) / dt;
      if (down.length === 0) air_s += dt;
      else {
        const fall = Math.max(fall_now, fall_m_s);
        // Summed steps may fall a rounding error short.
        if (air_s >= LANDING.air_s - dt / 2 && fall >= LANDING.fall_m_s && !quiet) {
          const each = Math.ceil(LANDING.puffs / down.length);
          for (const { at } of down.slice(0, LANDING.puffs)) {
            for (let n = 0; n < each; n++) {
              const side = n % 2 === 0 ? 1 : -1;
              puff('puff', at, side * spread(0.8, 3.2), spread(0.3, 1.6), spread(0.22, 0.4));
            }
          }
          const hard = Math.min(1, (fall - LANDING.fall_m_s) / (DIP.hard_m_s - LANDING.fall_m_s));
          dip ??= { age_s: 0, depth_m: DIP.least_m + (DIP.most_m - DIP.least_m) * hard };
        }
        air_s = 0;
      }
      fall_m_s = fall_now;

      view.parts.forEach((part, i) => {
        const before = previous.parts[i]!;
        if (before.attached && !part.attached && !quiet) breakOff(part, before);
      });
      previous = view;
    },

    celebrate(x_m, y_m) {
      if (calm()) return;
      const colours = Object.values(PALETTE.confetti);
      for (let i = 0; i < CONFETTI; i++) {
        add({
          kind: 'confetti',
          x_m: x_m + spread(-0.2, 0.2),
          y_m: y_m + spread(-0.2, 0.2),
          vx: spread(-12, 14),
          vy: spread(-1, 8),
          size_m: spread(0.18, 0.3),
          colour: colours[i % colours.length]!,
          line: '',
          angle: spread(0, Math.PI),
          spin: spread(-12, 12),
          life_s: spread(0.75, 0.98),
        });
      }
    },

    age(elapsed_s) {
      const t = Math.min(Math.max(elapsed_s, 0), PHYSICS.maxStepsPerFrame * dt);
      if (dip && (dip.age_s += t) * 1000 >= DIP.ms) dip = null;
      particles = particles.filter((p) => (p.age_s += t) < p.life_s);
      for (const p of particles) move(p, t, ground);
    },

    clear() {
      particles = [];
      dip = null;
    },

    get particles() {
      return particles;
    },

    get dip_m() {
      if (!dip) return 0;
      // Down fast, back slower.
      return dip.depth_m * Math.sin(Math.PI * Math.sqrt((dip.age_s * 1000) / DIP.ms));
    },
  };
}

function move(p: Particle, t: number, ground: readonly Point[]): void {
  const heavy = p.kind === 'chip';
  if (heavy) p.vy -= PHYSICS.gravity_m_s2 * t;
  else {
    // The air slows it; paper then sinks.
    const kept = Math.exp(-(p.kind === 'confetti' ? 3 : 4) * t);
    p.vx *= kept;
    p.vy *= kept;
    if (p.kind === 'confetti') p.vy -= 5 * t;
  }
  p.x_m += p.vx * t;
  p.y_m += p.vy * t;
  p.angle += p.spin * t;
  if (!heavy) return;
  const floor_m = groundAt(ground, p.x_m) + p.size_m / 2;
  if (p.y_m >= floor_m) return;
  p.y_m = floor_m;
  p.vx *= 0.6;
  p.vy = Math.abs(p.vy) * 0.4;
  p.spin *= 0.6;
}

/** Only chips fly in front of the car: it stays the first thing to see. */
export function drawParticles(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  particles: readonly Particle[],
  where: 'behind' | 'front',
): void {
  ctx.save();
  for (const p of particles) {
    if ((p.kind === 'chip') !== (where === 'front')) continue;
    const { x, y } = toScreen(camera, p.x_m, p.y_m);
    const share = p.age_s / p.life_s;
    const size = p.size_m * camera.scale;
    ctx.fillStyle = p.colour;
    if (p.kind === 'dust' || p.kind === 'puff') {
      // Grows and thins out.
      ctx.globalAlpha = 0.9 * (1 - share);
      ctx.beginPath();
      ctx.arc(x, y, size * (0.5 + share * 0.7), 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.globalAlpha = 1;
    // Shrinks away at its end.
    const side = size * Math.min(1, (1 - share) * 4);
    const [sin, cos] = [Math.sin(p.angle), Math.cos(p.angle)];
    /** A turned box around the particle. */
    const box = (w: number, h: number) => {
      const [ax, ay, bx, by] = [(cos * w) / 2, (sin * w) / 2, (-sin * h) / 2, (cos * h) / 2];
      ctx.beginPath();
      ctx.moveTo(x - ax - bx, y - ay - by);
      ctx.lineTo(x + ax - bx, y + ay - by);
      ctx.lineTo(x + ax + bx, y + ay + by);
      ctx.lineTo(x - ax + bx, y - ay + by);
      ctx.fill();
    };
    if (p.kind === 'chip') {
      ctx.fillStyle = p.line;
      box(side, side * 0.75);
      ctx.fillStyle = p.colour;
      box(side * 0.68, side * 0.45);
    } else {
      // Paper that flutters: it shows its edge now and then.
      box(side, side * (0.25 + 0.5 * Math.abs(Math.cos(p.angle * 1.7))));
    }
  }
  ctx.restore();
}
