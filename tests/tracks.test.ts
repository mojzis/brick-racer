/** R8: what each track is, and which car it takes to finish it. */
import { describe, expect, it } from 'vitest';
import { MEADOW, TRACKS, type Track } from '../src/data/tracks';
import { cameraAt, followHeight, toScreen } from '../src/render/camera';
import { botControls, runBot } from '../src/sim/bot';
import type { Blueprint } from '../src/sim/geometry';
import { createRace } from '../src/sim/race';
import { REF, UPGRADED } from './cars';
import { swap } from './drive';

const [, HILLS, JUNKYARD] = TRACKS as [Track, Track, Track];

/** `UPGRADED` with other wheels, motor and battery. */
const car = (wheel: 't1' | 't2' | 't3', motor: 't1' | 't2' | 't3', battery: 'small' | 't1' | 't2' | 't3') =>
  [
    ['wheel-t1', `wheel-${wheel}`],
    ['motor-t1', `motor-${motor}`],
    ['battery-small', `battery-${battery}`],
  ].reduce<Blueprint>((built, [from, to]) => swap(built, from as never, to as never), UPGRADED);

const onSeeds = (track: Track) =>
  [1, 2, 3, 4, 5, 6].map((seed) => ({ ...track, bumps: { ...track.bumps, seed } }));

describe('track data', () => {
  it('track data: nine tracks in the order they unlock', () => {
    expect(TRACKS.map((t) => [t.id, t.length_m])).toEqual([
      ['meadow', 200],
      ['hills', 250],
      ['junkyard', 350],
      ['canyon', 400],
      ['cliffs', 420],
      ['moon', 500],
      ['beach', 450],
      ['volcano', 480],
      ['islands', 520],
    ]);
  });

  it('track data: R12 only the moon and the islands have a gravity of their own', () => {
    expect(TRACKS.filter((t) => t.gravity_m_s2 !== undefined).map((t) => [t.id, t.gravity_m_s2])).toEqual([
      ['moon', 3.3],
      ['islands', 6],
    ]);
  });

  it('track data: a flat start, ground in order and past the finish', () => {
    for (const { id, points, length_m, bumps } of TRACKS) {
      points.slice(1).forEach(([x], i) => expect(x, id).toBeGreaterThan(points[i]![0]));
      // The car spawns at x = 0; its seat is a few metres further.
      expect(points.at(-1)![0], id).toBeGreaterThanOrEqual(length_m + 10);
      expect(points.filter(([x]) => x >= 0 && x <= 10).every(([, y]) => y === 0), id).toBe(true);
      expect(points[1], id).toEqual([14, 0]);
      expect(bumps.from_m, id).toBeGreaterThanOrEqual(10);
    }
  });

  it('track data: the meadow is as it was', () => {
    expect(MEADOW).toEqual({
      id: 'meadow',
      points: [
        [-3, 0], [14, 0], [16, 0.86], [18, 0], [28, 0], [36, 1.2], [45, 0.1], [55, 0], [63, 0.9],
        [72, 0.1], [78, 0.1], [79, 0.35], [80, 0.1], [83, 0.1], [84, 0.35], [85, 0.1], [92, 0.1],
        [98, 1.3], [99, 0.2], [112, 0.1], [113, -0.7], [116, -0.7], [118, 0], [128, 0], [138, 1.4],
        [150, 0], [160, 0.9], [170, 0], [182, 1], [194, 0], [230, 0],
      ],
      wall_height_m: 8,
      length_m: 200,
      bumps: { seed: 1, height_m: 0.05, spacing_m: 1, from_m: 12, to_m: 195 },
      features: [
        { at: [36], up_m: 0.3 },
        { at: [63], up_m: 0.3 },
        { at: [79, 84], up_m: 0.06 },
        { at: [98], up_m: 0.1 },
        { at: [138], up_m: 0.3 },
        { at: [160], up_m: 0.3 },
        { at: [182], up_m: 0.3 },
      ],
    });
  });
});

describe('track ladder', () => {
  it('track ladder: the hills need a tier-1 battery', { timeout: 30_000 }, () => {
    for (const track of onSeeds(HILLS)) {
      const small = runBot(car('t1', 't1', 'small'), track);
      expect(small.finished).toBe(false);
      expect(small.distance_m).toBeGreaterThanOrEqual(200);
      expect(small.distance_m).toBeLessThan(245);
      expect(runBot(car('t1', 't1', 't1'), track).finished).toBe(true);
    }
  });

  it('track ladder: the junkyard needs a tier-2 battery, or tier-2 motor and wheels', { timeout: 30_000 }, () => {
    for (const track of onSeeds(JUNKYARD)) {
      const t1 = runBot(car('t1', 't1', 't1'), track);
      expect(t1.finished).toBe(false);
      expect(t1.distance_m).toBeGreaterThanOrEqual(300);
      expect(t1.distance_m).toBeLessThan(345);
      expect(runBot(car('t1', 't1', 't2'), track).finished).toBe(true);
      expect(runBot(car('t2', 't2', 't1'), track).finished).toBe(true);
    }
  });

  it('track ladder: the starter finishes nowhere', () => {
    for (const track of TRACKS) {
      for (const on of onSeeds(track)) expect(runBot(REF, on).finished, on.id).toBe(false);
    }
  });

  it('track ladder: the best car finishes both new tracks', () => {
    for (const track of [HILLS, JUNKYARD]) {
      expect(runBot(car('t3', 't3', 't3'), track).finished, track.id).toBe(true);
    }
  });
});

describe('all tracks camera', () => {
  const SIZES = [[1280, 720], [863, 360], [568, 320]] as const;

  it.each([HILLS, JUNKYARD])(
    'all tracks camera: the car stays in view on the $id track',
    { timeout: 30_000 },
    (track) => {
      for (const blueprint of [car('t2', 't2', 't1'), car('t3', 't3', 't3')]) {
        const race = createRace({ blueprint, track });
        const seat = () => race.view().parts.find((p) => p.id === 'seat')!;
        let height_m = seat().y_m;
        let steps = 0;
        while (!race.result) {
          race.step(botControls(race.view()));
          steps++;
          const { x_m, y_m } = seat();
          height_m = followHeight(height_m, y_m);
          const parts = race.view().parts.filter((p) => p.attached);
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
      }
    },
  );
});
