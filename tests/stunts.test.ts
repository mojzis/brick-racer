import { describe, expect, it } from 'vitest';
import { land, NO_STUNTS, stepStunts, type Stunts } from '../src/sim/stunts';

const DT = 1 / 60;
const rad = (deg: number) => (deg * Math.PI) / 180;

interface Phase {
  seconds: number;
  airborne: boolean;
  /** Rotation spread evenly over the phase. */
  turn_deg?: number;
  headHit?: boolean;
}

function run(phases: Phase[], start: Stunts = NO_STUNTS): Stunts {
  let stunts = start;
  let angle = start.angle_rad;
  for (const { seconds, airborne, turn_deg = 0, headHit = false } of phases) {
    const steps = Math.round(seconds / DT);
    for (let i = 0; i < steps; i++) {
      angle += rad(turn_deg) / steps;
      // Fed wrapped, as a heading would be.
      const angle_rad = Math.atan2(Math.sin(angle), Math.cos(angle));
      stunts = stepStunts(stunts, { airborne, angle_rad, dt_s: DT, headHit });
    }
  }
  return stunts;
}

const GROUND: Phase = { seconds: 0.5, airborne: false };
const air = (seconds: number, turn_deg = 0): Phase => ({ seconds, airborne: true, turn_deg });
const jump = (seconds: number, turn_deg = 0) => run([GROUND, air(seconds, turn_deg), GROUND]);

describe('air time', () => {
  it('ignores a stretch of 0.1 s', () => {
    expect(jump(0.1).airtime_s).toBe(0);
  });

  it('counts a stretch of 0.5 s', () => {
    expect(jump(0.5).airtime_s).toBeCloseTo(0.5, 9);
  });

  it('counts a stretch of exactly 0.2 s', () => {
    expect(jump(0.2).airtime_s).toBeCloseTo(0.2, 9);
  });

  it('adds up stretches', () => {
    expect(run([GROUND, air(0.5), GROUND, air(0.3), GROUND]).airtime_s).toBeCloseTo(0.8, 9);
  });

  it('ignores the initial drop', () => {
    const stunts = run([air(1, 360), GROUND]);
    expect(stunts).toMatchObject({ airtime_s: 0, flips: 0 });
  });

  it('waits for touchdown or the finish', () => {
    const flying = run([GROUND, air(1, 360)]);
    expect(flying).toMatchObject({ airtime_s: 0, flips: 0 });
    expect(land(flying).airtime_s).toBeCloseTo(1, 9);
    expect(land(flying).flips).toBe(1);
  });
});

describe('flips', () => {
  it.each([
    [300, 0],
    [320, 1],
    [-360, 1],
    [720, 2],
  ])('%d° in one stretch gives %d', (turn, flips) => {
    expect(jump(1.5, turn).flips).toBe(flips);
  });

  it('nets out rocking back and forth', () => {
    expect(run([GROUND, air(0.5, 200), air(0.5, -200), GROUND]).flips).toBe(0);
  });

  it('does not carry rotation from one stretch to the next', () => {
    expect(run([GROUND, air(0.5, 180), GROUND, air(0.5, 180), GROUND]).flips).toBe(0);
  });

  it('gives 0 when the head hits on landing, but keeps the air time', () => {
    const stunts = run([GROUND, air(1, 360), { seconds: DT, airborne: false, headHit: true }]);
    expect(stunts.flips).toBe(0);
    expect(stunts.airtime_s).toBeCloseTo(1, 9);
  });
});
