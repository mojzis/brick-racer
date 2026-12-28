import { describe, expect, it, test } from 'vitest';
import { ISLANDS } from '../src/data/bird-tracks';
import { CLIFFS, MEADOW, MOON, TRACKS } from '../src/data/tracks';
import { findPart } from '../src/sim/geometry';
import { cameraAt, followed, followHeight, metresAcross, stayAtGround, toScreen, toWorld, type View } from '../src/render/camera';
import { markSize } from '../src/render/draw-ground';
import { groundAt, groundToDraw } from '../src/render/ground-line';
import { reachOf, seatOf } from '../src/render/race-view';
import { lookOf } from '../src/render/track-look';
import { buildGround } from '../src/sim/terrain';
import { botControls } from '../src/sim/bot';
import { createRace } from '../src/sim/race';
import { blockCar } from './big-cars';
import { MOON_REF, REF, UPGRADED } from './cars';
import { ridesOn } from './drive';

const SIZES = [[1280, 720], [863, 360], [568, 320]] as const;

describe('camera', () => {
  it('converts there and back, y up', () => {
    const camera = cameraAt(12, 1.5, 863, 360);
    const at = toScreen(camera, 14, 3);
    expect(toWorld(camera, at.x, at.y).x_m).toBeCloseTo(14);
    expect(toWorld(camera, at.x, at.y).y_m).toBeCloseTo(3);
    expect(toScreen(camera, 14, 4).y).toBeLessThan(at.y);
  });

  it('keeps the followed point a third from the left, with 24 m across', () => {
    const camera = cameraAt(12, 1.5, 960, 540);
    expect(toScreen(camera, 12, 1.5).x).toBeCloseTo(320);
    expect(toWorld(camera, 960, 0).x_m - camera.left_m).toBeCloseTo(24);
  });

  it('ignores small ups and downs and follows large ones', () => {
    expect(followHeight(1, 1.4)).toBe(1);
    expect(followHeight(1, 0.6)).toBe(1);
    expect(followHeight(1, 5)).toBe(4);
    expect(followHeight(1, -5)).toBe(-4);
  });

  it.each([
    ['C1', REF],
    ['C2', UPGRADED],
  ])('keeps the car in view for every step of the %s run', (_name, blueprint) => {
    const race = createRace({ blueprint, track: MEADOW });
    const seat = () => race.view().parts.find((p) => p.id === 'seat')!;
    let height_m = seat().y_m;
    let steps = 0;
    while (!race.result) {
      race.step(botControls(race.view()));
      steps++;
      const { x_m, y_m } = seat();
      height_m = followHeight(height_m, y_m);
      const { parts } = race.view();
      for (const [width, height] of SIZES) {
        const camera = cameraAt(x_m, height_m, width, height);
        for (const part of parts) {
          const { x, y } = toScreen(camera, part.x_m, part.y_m);
          const inside = x > 0 && x < width && y > 0 && y < height;
          if (!inside) expect.fail(`part ${part.index} at ${x},${y} of ${width}×${height}`);
        }
      }
    }
    expect(steps).toBeGreaterThan(600);
  });

  it('keeps the car in view with the deepest dip on every frame', () => {
    const race = createRace({ blueprint: UPGRADED, track: MEADOW });
    const seat = () => race.view().parts.find((p) => p.id === 'seat')!;
    let height_m = seat().y_m;
    while (!race.result) {
      race.step(botControls(race.view()));
      const { x_m, y_m } = seat();
      height_m = followHeight(height_m, y_m);
      for (const [width, height] of SIZES) {
        const camera = cameraAt(x_m, height_m - 0.25, width, height);
        for (const part of race.view().parts) {
          const { y } = toScreen(camera, part.x_m, part.y_m);
          if (y <= 0 || y >= height) expect.fail(`part ${part.index} at ${y} of ${height}`);
        }
      }
    }
    expect(race.result.finished).toBe(true);
  });

  it('knows which point it follows', () => {
    expect(followed(cameraAt(12, 1.5, 863, 360), 863)).toBeCloseTo(12);
  });
});

describe('R14 the race camera and big cars', () => {
  const CARS = [
    ['REF', REF],
    ['UPGRADED', UPGRADED],
    ['24 x 4, seat in front', blockCar(24, 4, 23, 2)],
    ['24 x 4, seat at the back', blockCar(24, 4, 0, 2)],
    ['12 x 8, seat on top', blockCar(12, 8, 6, 6)],
  ] as const;

  /** Steps of the bot's run in which some of an attached part is off the screen. */
  function outside(car: typeof REF, track: typeof MEADOW, across?: number, asked: View | undefined = lookOf(track.id).view, enough = Infinity) {
    const race = createRace({ blueprint: car, track });
    const reach = reachOf(race.view());
    let height_m = seatOf(race.view()).y_m;
    const out = SIZES.map(() => 0);
    let steps = 0;
    for (; !race.result && Math.min(...out) < enough; steps++) {
      const view = race.view();
      race.step(botControls(view));
      const seat = seatOf(view);
      height_m = followHeight(height_m, seat.y_m);
      SIZES.forEach(([width, height], i) => {
        // With the deepest dip and without.
        const off = [0, 0.25].some((dip_m) => {
          const across_m = across ?? metresAcross(reach, width, height, asked);
          const camera = cameraAt(seat.x_m, height_m - dip_m, width, height, across_m);
          return view.parts.some((p) => {
            if (!p.attached) return false;
            const part = findPart(p.id)!;
            const r = part.kind === 'wheel' ? part.radius_m * camera.scale : 0;
            const { x, y } = toScreen(camera, p.x_m, p.y_m);
            return x < r || x > width - r || y < r || y > height - r;
          });
        });
        if (off) out[i]!++;
      });
    }
    return { out, steps };
  }

  it.each(CARS)('R14 %s stays on the screen on every track', { timeout: 60_000 }, (_name, car) => {
    for (const track of TRACKS) {
      const { out, steps } = outside(car, track);
      expect(out, track.id).toEqual([0, 0, 0]);
      expect(steps).toBeGreaterThan(200);
    }
  });

  it('R14 can fail: with 24 m the long car is never whole on the screen', { timeout: 60_000 }, () => {
    const { out, steps } = outside(CARS[2][1], MEADOW, 24);
    expect(out).toEqual([steps, steps, steps]);
  });

  it('R14 can fail: with room for the upright car only, a long car on the cliffs is cut off', { timeout: 60_000 }, () => {
    const { out } = outside(CARS[3][1], CLIFFS, undefined, {}, 100);
    expect(Math.min(...out)).toBe(100);
  });

  it.each(TRACKS)('R14 the first cars see as much of the $id as that track asks for', (track) => {
    for (const blueprint of [REF, UPGRADED]) {
      const reach = reachOf(createRace({ blueprint, track }).view());
      for (const [width, height] of SIZES) {
        expect(metresAcross(reach, width, height, lookOf(track.id).view)).toBe(track === MOON ? 36 : track === ISLANDS ? 28 : 24);
      }
    }
  });

  it.each(SIZES)('R14 at %i x %i the first cars keep 24 m, big ones get more', (width, height) => {
    const across = (car: typeof REF) =>
      metresAcross(reachOf(createRace({ blueprint: car, track: MEADOW }).view()), width, height);
    expect(across(REF)).toBe(24);
    expect(across(UPGRADED)).toBe(24);
    // The last wheel's middle is 11.5 m behind the seat's, its radius 0.55 m and the room 0.5 m:
    // a third of the screen.
    expect(across(CARS[2][1])).toBeCloseTo(3 * 12.55);
    expect(across(blockCar(24, 12, 23, 10))).toBeGreaterThan(36);
    expect(across(blockCar(24, 12, 23, 10))).toBeLessThan(45);
  });

  it.each(TRACKS)('R14 the ground drawn on $id reaches past the widest view of the finish', (track) => {
    const race = createRace({ blueprint: blockCar(24, 12, 23, 10), track });
    const finish_m = seatOf(race.view()).x_m + track.length_m;
    const ground = buildGround(track);
    const drawn = groundToDraw(ground);
    expect(drawn.slice(0, -1)).toEqual(ground);
    for (const [width, height] of SIZES) {
      const across_m = metresAcross(reachOf(race.view()), width, height, lookOf(track.id).view);
      const camera = cameraAt(finish_m, 0, width, height, across_m);
      expect(drawn.at(-1)!.x).toBeGreaterThan(toWorld(camera, width, 0).x_m + 5);
    }
  });

  it('R14 the number of a distance sign is at least 11 px high', () => {
    expect(markSize(cameraAt(0, 0, 568, 320, 40).scale)).toBeGreaterThanOrEqual(11);
    // As before for a small car.
    expect(markSize(1280 / 24)).toBeCloseTo(32);
  });
});

/**
 * For each view the share of the steps, over moon rides 1 to 6, in which no ground from the car to the right
 * edge is on the screen. The rides run once for all of them.
 */
function groundOutOfSight(views: readonly View[]): number[] {
  const [width, height] = [863, 360];
  let steps = 0;
  const unseen = views.map(() => 0);
  for (const track of ridesOn(MOON).slice(0, 6)) {
    const race = createRace({ blueprint: MOON_REF, track });
    const ground = buildGround(track);
    const reach = reachOf(race.view());
    const across_m = views.map((asked) => metresAcross(reach, width, height, asked));
    let height_m = seatOf(race.view()).y_m;
    while (!race.result) {
      race.step(botControls(race.view()));
      steps++;
      const { x_m, y_m } = seatOf(race.view());
      height_m = stayAtGround(followHeight(height_m, y_m), groundAt(ground, x_m));
      across_m.forEach((across, i) => {
        const { x_m: right_m, y_m: bottom_m } = toWorld(cameraAt(x_m, height_m, width, height, across), width, height);
        let seen = false;
        for (let at = x_m; at <= right_m && !seen; at += 0.5) seen = groundAt(ground, at) > bottom_m;
        if (!seen) unseen[i]!++;
      });
    }
    expect(race.result.finished).toBe(true);
  }
  return unseen.map((count) => count / steps);
}

test('R12 on the moon the ground ahead stays in sight during the long jumps; with 24 m it would not', () => {
  const [own, usual] = groundOutOfSight([lookOf('moon').view!, { least_m: 24 }]);
  expect(own).toBeLessThanOrEqual(0.03);
  // The negative control.
  expect(usual).toBeGreaterThan(0.15);
});
