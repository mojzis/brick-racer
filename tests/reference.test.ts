/** Reference cases C1 to C4 and C6 (docs/pitches/v1.md) on track 1 with the bot driver. */
import { describe, expect, it } from 'vitest';
import { PRICES } from '../src/data/economy';
import { MEADOW, type Track } from '../src/data/tracks';
import { coinsFor } from '../src/game/coins';
import { botControls, runBot } from '../src/sim/bot';
import type { Blueprint } from '../src/sim/geometry';
import { createRace, type Race } from '../src/sim/race';
import { LOW, REF, TALL, UPGRADED } from './cars';

// Track 1 is 200 m long.
const QUARTER_M = 50;
const C1_MIN_M = 60;

function expectC1(track: Track) {
  const result = runBot(REF, track);
  expect(result.distance_m).toBeGreaterThanOrEqual(C1_MIN_M);
  expect(result.distance_m).toBeLessThan(200);
  expect(result.finished).toBe(false);
  expect(result.end).not.toBe('timeout');
}

function expectC2(track: Track) {
  const result = runBot(UPGRADED, track);
  expect(result).toMatchObject({ finished: true, end: 'finish', distance_m: 200 });
  expect(result.time_s).toBeGreaterThan(0);
}

/** Both halves of C3: the tall car falls early, the same parts stacked low do not. */
function c3Holds(track: Track): boolean {
  const tall = runBot(TALL, track);
  const low = runBot(LOW, track);
  return tall.end === 'head' && tall.distance_m < QUARTER_M && low.distance_m >= QUARTER_M;
}

it('C1 the starter car gets past 30 % and does not finish', () => {
  expectC1(MEADOW);
});

it('C2 the tier-1 upgrade finishes', () => {
  expectC2(MEADOW);
});

describe('C3 top-heavy tips', () => {
  it('C3 the car with the motor on top hits its head before 25 %', () => {
    const result = runBot(TALL, MEADOW);
    expect(result).toMatchObject({ end: 'head', finished: false });
    expect(result.distance_m).toBeLessThan(QUARTER_M);
  });

  it('C3 the same parts with the motor low get past 25 %', () => {
    expect(runBot(LOW, MEADOW).distance_m).toBeGreaterThanOrEqual(QUARTER_M);
  });
});

const cheapest = (tier: 0 | 1 | 2) => Math.min(...Object.values(PRICES).map((p) => p[tier]));

function expectC6(track: Track) {
  const coins = coinsFor(runBot(REF, track)).total;
  expect(coins).toBeGreaterThanOrEqual(cheapest(0));
  expect(coins).toBeLessThan(cheapest(2));
  // Three such runs buy the tier-1 motor and both tier-1 wheels.
  expect(3 * coins).toBeGreaterThanOrEqual(PRICES.motor[0] + 2 * PRICES.wheel[0]);
}

it('C6 one starter run buys something, but nothing of tier 3', () => {
  expectC6(MEADOW);
});

describe('C4 determinism', () => {
  /** The result and where every part ended up, by blueprint part. */
  function outcome(race: Race) {
    const { parts, ...view } = race.view();
    const sorted = parts
      .map(({ id, x_m, y_m, angle_rad }) => ({ id, x_m, y_m, angle_rad }))
      .sort((a, b) => a.x_m - b.x_m || a.y_m - b.y_m);
    return { result: race.result, view, parts: sorted };
  }

  const start = (blueprint: Blueprint = UPGRADED) => createRace({ blueprint, track: MEADOW });
  const advance = (race: Race) => race.step(botControls(race.view()));
  function run(race: Race) {
    while (!race.result) advance(race);
    return outcome(race);
  }

  it('C4 gives the same result twice', () => {
    expect(run(start())).toEqual(run(start()));
  });

  it('C4 is not affected by another race stepped in between', () => {
    const alone = run(start());
    const watched = start();
    const other = start(TALL);
    while (!watched.result) {
      advance(watched);
      advance(other);
    }
    expect(outcome(watched)).toEqual(alone);
  });

  it('C4 does not depend on the order of the parts', () => {
    const reversed = { parts: [...UPGRADED.parts].reverse() };
    expect(run(start(reversed))).toEqual(run(start()));
  });
});

describe('bump seeds', () => {
  const tracks = [2, 3, 4, 5, 6].map((seed) => ({
    ...MEADOW,
    bumps: { ...MEADOW.bumps, seed },
  }));

  it('bump seeds: C1 and C2 hold on 5 of 5', () => {
    expect(tracks.map((t) => t.bumps.seed)).not.toContain(MEADOW.bumps.seed);
    for (const track of tracks) {
      expectC1(track);
      expectC2(track);
    }
  });

  it('bump seeds: C6 holds on 5 of 5', () => {
    for (const track of tracks) expectC6(track);
  });

  it('bump seeds: C3 holds on at least 4 of 5', () => {
    expect(tracks.filter(c3Holds).length).toBeGreaterThanOrEqual(4);
  });
});

it('weld sag: the starter car stays within 10° of its seat over the C1 run', () => {
  const race = createRace({ blueprint: REF, track: MEADOW });
  let sag_rad = 0;
  while (!race.result) {
    race.step(botControls(race.view()));
    const { parts, angle_rad } = race.view();
    for (const part of parts) {
      if (part.id === 'wheel-small') continue;
      sag_rad = Math.max(sag_rad, Math.abs(part.angle_rad - angle_rad));
    }
  }
  expect((sag_rad * 180) / Math.PI).toBeLessThan(10);
});
