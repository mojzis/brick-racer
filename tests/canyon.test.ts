/** R12: gaps without a floor, the fall that ends a run, and gravity as a value of the track. */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { PHYSICS } from '../src/data/physics';
import { ISLANDS } from '../src/data/bird-tracks';
import { CANYON, gravityOf, HILLS, JUNKYARD, MEADOW, MOON, TRACKS, type Track } from '../src/data/tracks';
import { coinsFor } from '../src/game/coins';
import { cameraAt, followHeight, stayAtGround, toScreen } from '../src/render/camera';
import { carriesSign, markSize, signTop } from '../src/render/draw-ground';
import { groundAt, groundToDraw, overGap } from '../src/render/ground-line';
import { seatOf } from '../src/render/race-view';
import { botControls, runBot } from '../src/sim/bot';
import type { Blueprint } from '../src/sim/geometry';
import { createRace, type Controls, type Race } from '../src/sim/race';
import { rideTrack } from '../src/sim/ride';
import { runEnd } from '../src/sim/run-end';
import { buildGround, inGap, ledgesOf } from '../src/sim/terrain';
import { REF, UPGRADED } from './cars';
import { drive, finish, GAS, IDLE, swap, track } from './drive';

const WIDTH_M = { least: 2, most: 6 };

/** What is wrong with the gaps of a track, as text; empty if nothing is. */
function wrongGaps({ points, gaps = [] }: Track): string[] {
  const xs = points.map(([x]) => x);
  return gaps.flatMap((rim) => {
    const i = xs.indexOf(rim);
    if (i < 0) return [`${rim} is no point`];
    if (i === xs.length - 1) return [`${rim} is the last point`];
    // A chain takes two points.
    if (i === 0 || gaps.includes(xs[i - 1]!)) return [`${rim} has no ledge before it`];
    const wide = xs[i + 1]! - rim;
    return wide < WIDTH_M.least || wide > WIDTH_M.most ? [`${rim} is ${wide} m wide`] : [];
  });
}

const withGap = (points: [number, number][], ...gaps: number[]): Track => ({ ...track(points), gaps });

describe('R12 gaps in the track data', () => {
  it('R12 every gap is 2 to 6 m wide, from a point of the track to the next, on every ride', () => {
    for (const on of TRACKS) {
      for (let seed = 0; seed <= 200; seed++) expect(wrongGaps(rideTrack(on, seed)), `${on.id} ${seed}`).toEqual([]);
      expect(wrongGaps(rideTrack(on, 2 ** 32 - 1)), on.id).toEqual([]);
    }
    expect(CANYON.gaps).toHaveLength(6);
  });

  it('R12 a gap at no point, at the last point, too wide, too narrow or without a ledge is noticed', () => {
    const points: [number, number][] = [[12, 0], [15, 0], [18, 0], [30, 0], [31, 0]];
    expect(wrongGaps(withGap(points, 12))).toEqual([]);
    expect(wrongGaps(withGap(points, 13))).toEqual(['13 is no point']);
    expect(wrongGaps(withGap(points, 31))).toEqual(['31 is the last point']);
    expect(wrongGaps(withGap(points, 18, 30))).toEqual(['18 is 12 m wide', '30 has no ledge before it']);
    expect(wrongGaps(withGap(points, 30))).toEqual(['30 is 1 m wide']);
  });

  it('R12 a rim that a feature moves takes its gap along', () => {
    const on = { ...withGap([[12, 0], [15, 0], [30, 0]], 12), features: [{ at: [12], along_m: 0.5 }] };
    const ride = rideTrack(on, 3);
    expect(ride.points[1]![0]).not.toBe(12);
    expect(ride.gaps).toEqual([ride.points[1]![0]]);
    expect(buildGround(ride).filter((p) => p.gap)).toHaveLength(1);
    expect(on.gaps).toEqual([12]);
  });
});

describe('R12 the ground', () => {
  it('R12 no point lies inside a gap, and there is one ledge more than gaps', () => {
    for (const seed of [0, 1, 2, 3]) {
      const ride = rideTrack(CANYON, seed);
      const ground = buildGround(ride);
      const xs = ride.points.map(([x]) => x);
      for (const rim of ride.gaps!) {
        const far = xs[xs.indexOf(rim) + 1]!;
        expect(ground.filter(({ x }) => x > rim && x < far)).toEqual([]);
        expect(ground.find(({ x }) => x === rim)).toMatchObject({ gap: true });
      }
      const ledges = ledgesOf(ground);
      expect(ledges).toHaveLength(ride.gaps!.length + 1);
      expect(ledges.flat()).toEqual(ground);
      for (const ledge of ledges) expect(ledge.length).toBeGreaterThan(1);
    }
  });

  it('R12 a track without gaps has one ledge and the ground it had before there were gaps', () => {
    // Taken from commit 5dd4308.
    const before: [Track, number, string][] = [
      [MEADOW, 0, '23faaae6ce2b8764'], [MEADOW, 7, 'afab86a53c06bb6a'],
      [HILLS, 0, 'cf6ee1c516d8e3df'], [HILLS, 7, 'd8730619a8f45eba'],
      [JUNKYARD, 0, '73796be7d8645757'], [JUNKYARD, 7, 'e6f241e258b1cdc4'],
    ];
    for (const [on, seed, hash] of before) {
      const ground = buildGround(rideTrack(on, seed));
      expect(ledgesOf(ground)).toEqual([ground]);
      const now = createHash('sha256').update(JSON.stringify(ground)).digest('hex').slice(0, 16);
      expect(now, `${on.id} ${seed}`).toBe(hash);
    }
  });

  it('R12 only what lies between the rims is over a gap', () => {
    const ground = buildGround(withGap([[12, 0], [15, 1], [30, 1]], 12));
    expect([11.9, 12, 12.01, 14.99, 15, 15.1, 40, -9].map((x) => overGap(ground, x)))
      .toEqual([false, false, true, true, false, false, false, false]);
    expect(groundAt(ground, 13.5)).toBeCloseTo(0.5);
  });
});

/** Each case has margin: it falls too with the rim elsewhere from 11 to 30 m. */
const FALLS: [string, Blueprint, [number, number][]][] = [
  ['the starter car into a level gap', REF, [[12, 0], [18, 0], [260, 0]]],
  ['the tier-1 car against a higher ledge', UPGRADED, [[12, 0], [18, 1], [260, 1]]],
];
const seatX = (race: Race) => seatOf(race.view()).x_m;

describe('R12 the fall', () => {
  it.each(FALLS)('R12 %s ends the run soon with fall, and earns nothing', (_, car, points) => {
    const race = createRace({ blueprint: car, track: withGap(points, 12) });
    let steps = 0;
    while (!race.result) {
      race.step(GAS);
      if (seatX(race) > 12) steps++;
    }
    const { result } = race;
    expect(result).toMatchObject({ end: 'fall', finished: false, time_s: null, flips: 0, airtime_s: 0 });
    expect(result.distance_m).toBeGreaterThanOrEqual(15);
    expect(result.distance_m).toBeLessThan(16.5);
    expect(steps).toBeLessThanOrEqual(110);
    expect(coinsFor(result).total).toBe(5);
    expect(seatOf(race.view()).y_m).toBeLessThan(-PHYSICS.fallDepth_m);
  });

  it('R12 can fail: without the gap the same cars drive on', () => {
    const ends = FALLS.map(([, car, points]) => {
      const race = createRace({ blueprint: car, track: track(points) });
      finish(race);
      return race.result!.end;
    });
    expect(ends).toEqual(['battery', 'finish']);
  });

  it('R12 in one step the head comes before the fall, and the fall before the finish', () => {
    const all = { headOnGround: true, fallen: true, atFinish: true, stopped: true, atRunCap: true };
    expect(runEnd(all)).toBe('head');
    expect(runEnd({ ...all, headOnGround: false })).toBe('fall');
    expect(runEnd({ ...all, headOnGround: false, fallen: false })).toBe('finish');
  });

  it('R12 the car drops on after a fall, and its result stays', () => {
    const [, car, points] = FALLS[0]!;
    const race = createRace({ blueprint: car, track: withGap(points, 12) });
    finish(race);
    const [result, before] = [race.result, race.view()];
    for (let i = 0; i < 60; i++) race.coast();
    const after = race.view();
    expect(seatOf(after).y_m).toBeLessThan(seatOf(before).y_m - 5);
    expect(race.result).toEqual(result);
    const { distance_m, battery, rocket, time_s } = before;
    expect(after).toMatchObject({ distance_m, battery, rocket, time_s });
  });

  it('R12 coasting moves nothing after a finish, an empty battery or a quit', () => {
    const ended = [
      createRace({ blueprint: REF, track: track([[100, 0]], 10) }),
      createRace({ blueprint: REF, track: track([[400, 0]], 390) }),
      createRace({ blueprint: REF, track: track([[100, 0]]) }),
    ];
    ended.slice(0, 2).forEach((race) => finish(race));
    for (let i = 0; i < 60; i++) ended[2]!.step(GAS);
    ended[2]!.quit();
    expect(ended.map((race) => race.result!.end)).toEqual(['finish', 'battery', 'quit']);
    for (const race of ended) {
      const view = race.view();
      race.coast();
      expect(race.view()).toEqual(view);
    }
  });

  it('R12 the sides of a gap are no ground: a wheel on them neither climbs nor lands', () => {
    // A car that hangs in the gap at the far side, gas held, goes down and not up.
    const race = createRace({ blueprint: REF, track: withGap([[12, 0], [18, 0.6], [260, 0.6]], 12) });
    let highest = -Infinity;
    while (!race.result) {
      race.step(GAS);
      const { y_m } = seatOf(race.view());
      if (y_m < -1) highest = Math.max(highest, y_m);
      if (highest > -Infinity) expect(y_m).toBeLessThanOrEqual(-1 + 1e-6);
    }
    expect(race.result).toMatchObject({ end: 'fall', airtime_s: 0 });
  });
});

describe('R12 a car caught in a gap', () => {
  /** Runs to the end; `down_s` = how long a part had been down in a gap by then. */
  function caught(seed: number, controls: (race: Race) => Controls) {
    const on = rideTrack(CANYON, seed);
    const ground = buildGround(on);
    const race = createRace({ blueprint: REF, track: on });
    let clear_s = 0;
    while (!race.result) {
      race.step(controls(race));
      const { parts, time_s } = race.view();
      if (!parts.some((p) => p.attached && inGap(ground, p.x_m, p.y_m))) clear_s = time_s;
    }
    const { time_s, battery } = race.view();
    return { end: race.result.end, down_s: time_s - clear_s, x_m: seatX(race), battery };
  }

  // Each of them hung for 16 s until its battery was empty.
  it.each([4, 12, 52, 62, 100, 152, 157, 214, 259])(
    'R12 between the rims, the seat above them: ride %i ends with fall after 2 s', (seed) => {
      const { end, down_s, x_m, battery } = caught(seed, () => GAS);
      expect(end).toBe('fall');
      expect(down_s).toBeGreaterThan(PHYSICS.caught_s - 0.05);
      expect(down_s).toBeLessThan(3);
      expect(battery).toBeGreaterThan(0.2);
      expect(x_m).toBeLessThan(38.4);
    },
  );

  it.each([22, 65, 68, 278])('R12 only by the rear wheel, the seat past the gap: ride %i too', (seed) => {
    const { end, down_s, x_m } = caught(seed, () => GAS);
    expect(end).toBe('fall');
    expect(down_s).toBeLessThan(3);
    expect(x_m).toBeGreaterThan(38.7);
  });

  it('R12 also with the bot, and with the brake held once the car hangs', () => {
    expect(caught(12, (race) => botControls(race.view())).end).toBe('fall');
    const braking = caught(4, (race) => (seatX(race) < 36.8 ? GAS : { ...IDLE, brake: true }));
    expect(braking.end).toBe('fall');
    expect(braking.down_s).toBeLessThan(3);
  });

  // The wheels stand on 0.25 and 2.75 m.
  it('R12 a car that stands with the brake across a gap, with no part down in it, is left alone', () => {
    const on = withGap([[1.35, 0], [1.65, 0], [260, 0]], 1.35);
    const ground = buildGround(on);
    const race = createRace({ blueprint: REF, track: on });
    drive(race, { ...IDLE, brake: true }, 10);
    const { parts } = race.view();
    expect(parts.filter((p) => overGap(ground, p.x_m)).length).toBeGreaterThan(0);
    expect(parts.filter((p) => inGap(ground, p.x_m, p.y_m))).toEqual([]);
    expect(race.result).toBeNull();
    // It can still drive off.
    drive(race, GAS, 3);
    expect(race.view().distance_m).toBeGreaterThan(5);
  });

  it('R12 only between the rims and below the line from one to the other is down in a gap', () => {
    const ground = buildGround(withGap([[12, 0], [15, 1], [30, 1]], 12));
    const at: [number, number][] = [[13.5, 0.4], [13.5, 0.6], [11.9, -1], [12, -1], [15, -1], [12.1, -20]];
    expect(at.map(([x, y]) => inGap(ground, x, y))).toEqual([true, false, false, false, false, true]);
  });
});

describe('R12 the camera at a gap', () => {
  it('R12 it stops 1 m below the line from rim to rim while the car falls', () => {
    const [, car, points] = FALLS[1]!;
    const on = withGap(points, 12);
    const ground = groundToDraw(buildGround(on));
    const race = createRace({ blueprint: car, track: on });
    let height_m = seatOf(race.view()).y_m;
    let held = 0;
    const follow = () => {
      const { x_m, y_m } = seatOf(race.view());
      const free = followHeight(height_m, y_m);
      height_m = stayAtGround(free, groundAt(ground, x_m));
      expect(height_m).toBeGreaterThanOrEqual(groundAt(ground, x_m) - 1);
      // Above the ground line nothing changes.
      if (y_m >= groundAt(ground, x_m)) expect(height_m).toBe(free);
      else held++;
    };
    while (!race.result) {
      race.step(GAS);
      follow();
    }
    for (let i = 0; i < 60; i++) {
      race.coast();
      follow();
    }
    expect(held).toBeGreaterThan(60);
    const { x_m, y_m } = seatOf(race.view());
    expect(toScreen(cameraAt(x_m, height_m, 863, 360), x_m, y_m).y).toBeGreaterThan(360);
  });
});

describe('R12 gravity', () => {
  it('R12 a track without a value has the usual gravity, and the canyon is one', () => {
    const others = TRACKS.filter((on) => on !== MOON && on !== ISLANDS);
    expect(others).toHaveLength(TRACKS.length - 2);
    expect(others.map(gravityOf)).toEqual(others.map(() => 10));
    expect(gravityOf({ ...CANYON, gravity_m_s2: 3 })).toBe(3);
  });

  it('R12 a third of the gravity gives at least 0.5 s more air, 10 changes nothing', () => {
    const on = track([[20, 0], [30, 1], [31, 0], [120, 0]], 60);
    for (const car of [REF, swap(UPGRADED, 'battery-small', 'battery-t1')]) {
      const plain = runBot(car, on);
      expect(plain.finished).toBe(true);
      expect(runBot(car, { ...on, gravity_m_s2: 10 })).toEqual(plain);
      const light = runBot(car, { ...on, gravity_m_s2: 10 / 3 });
      expect(light.finished).toBe(true);
      expect(light.airtime_s).toBeGreaterThanOrEqual(plain.airtime_s + 0.5);
    }
  });

  it('R12 a ride keeps the gravity of its track', () => {
    expect(rideTrack({ ...CANYON, gravity_m_s2: 3 }, 5).gravity_m_s2).toBe(3);
  });
});

describe('R12 distance signs', () => {
  it('R12 none stands over a gap, also not with half its post', () => {
    const ground = buildGround(withGap([[12, 0], [18, 0], [60, 0]], 12));
    expect([11, 11.95, 12.5, 15, 17.95, 18.05, 18.1].map((x) => carriesSign(ground, x)))
      .toEqual([true, false, false, false, false, false, true]);
  });

  it('R12 on the hills on a phone every sign stays below the HUD and over the ground', () => {
    const [width, height] = [863, 360];
    const ground = groundToDraw(buildGround(HILLS));
    const race = createRace({ blueprint: swap(UPGRADED, 'battery-small', 'battery-t1'), track: HILLS });
    const start_x_m = seatX(race);
    let height_m = seatOf(race.view()).y_m;
    let slid = 0;
    let least = Infinity;
    while (!race.result) {
      race.step(botControls(race.view()));
      const { x_m, y_m } = seatOf(race.view());
      height_m = followHeight(height_m, y_m);
      const camera = cameraAt(x_m, height_m, width, height);
      for (let at = 0; at < HILLS.length_m; at += 10) {
        const foot = toScreen(camera, start_x_m + at, groundAt(ground, start_x_m + at));
        if (foot.x < -40 || foot.x > width + 40) continue;
        const top = signTop(foot.y, camera.scale);
        expect(top).toBeGreaterThanOrEqual(76 + 2);
        least = Math.min(least, foot.y - (top + markSize(camera.scale)));
        // Its own height, where nothing is in the way.
        const free = foot.y - 2.8 * camera.scale - markSize(camera.scale);
        if (free >= 80) expect(top).toBe(free);
        else slid++;
      }
    }
    expect(race.result.finished).toBe(true);
    expect(slid).toBeGreaterThan(100);
    expect(least).toBeGreaterThan(0);
  });
});
