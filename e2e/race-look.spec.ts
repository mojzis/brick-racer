/** R18: backdrops and ground, by `drawRace` itself on canvases of the test's own. */
import { expect, test, type Page } from '@playwright/test';
import { build as bundle } from 'vite';
import { TRACKS } from '../src/data/tracks';
import { lookOf, type TrackLook } from '../src/render/track-look';
import type * as Drawing from './drawing';

let drawing: string;

test.beforeAll(async () => {
  const built = await bundle({
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      lib: { entry: 'e2e/drawing.ts', name: 'drawing', formats: ['iife'] },
    },
  });
  const [{ output }] = built as unknown as [{ output: [{ code: string }] }];
  drawing = output[0].code;
});

test.beforeEach(async ({ page }) => {
  await page.goto('about:blank');
  await page.addScriptTag({ content: `${drawing};window.drawing = drawing;` });
  // `shot(track, look, x_m, width, height)`: the pixels of a race with an empty car at `x_m`.
  await page.evaluate(() => {
    const { cameraAt, drawRace, groundAt, buildGround } = (window as unknown as Window_).drawing;
    (window as unknown as Window_).shot = (track, look, x_m, width, height) => {
      const canvas = document.createElement('canvas');
      Object.assign(canvas, { width, height });
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      const ground = buildGround(track);
      const camera = cameraAt(x_m, groundAt(ground, x_m) + 1, width, height);
      const course = {
        ground, look, wall_height_m: track.wall_height_m,
        // Without marks and flag where only the backdrop counts.
        ...(look.soil === 'transparent'
          ? { start_x_m: 9999, length_m: 0 }
          : { start_x_m: 0, length_m: track.length_m }),
      };
      drawRace(ctx, width, height, camera, course, { view: { parts: [] }, order: [] } as never);
      return { data: ctx.getImageData(0, 0, width, height).data, ground, camera };
    };
  });
});

type Track = (typeof TRACKS)[number];
type Window_ = Window & {
  drawing: typeof Drawing;
  shot(track: Track, look: TrackLook, x_m: number, width: number, height: number): {
    data: Uint8ClampedArray;
    ground: { x: number; y: number }[];
    camera: Drawing.Camera;
  };
};

const SIZES = [[1280, 720], [863, 360]] as const;
/** Distance and battery as measured on the page: centred, down to 76 px, without a safe area. */
const HUD = { width: 124, bottom: 76 };
const NONE = 'transparent';
const CLEAR = { light: NONE, base: NONE, shade: NONE };

/** Only the backdrop: everything on the ground is see-through, so nothing covers it. */
const bare = (look: TrackLook): TrackLook => ({
  ...look, turf: CLEAR, soil: NONE, deep: NONE, pebble: CLEAR,
});

const light = (rgb: number[]) => rgb[0]! + rgb[1]! + rgb[2]!;
const rgb = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));

for (const track of TRACKS) {
  const look = lookOf(track.id);

  test(`R18 race: the sky of ${track.id} changes from top to horizon`, async ({ page }) => {
    const only = { ...bare(look), layers: [], landmark: { ...look.landmark, ...CLEAR } };
    for (const [width, height] of SIZES) {
      const [top, low] = await page.evaluate(
        ([track, only, width, height]) => {
          const { data } = (window as unknown as Window_).shot(track, only, 65, width, height);
          return [0, Math.floor(height * 0.6)].map((y) => {
            const at = (y * width + 5) * 4;
            return [...data.slice(at, at + 3)];
          });
        },
        [track, only, width, height] as const,
      );
      const apart = Math.max(...top!.map((c, i) => Math.abs(c - low![i]!)));
      expect(apart, `${width}`).toBeGreaterThan(30);
      expect(light(low!)).toBeGreaterThan(light(top!));
    }
  });

  test(`R18 race: each layer of ${track.id} moves by its own share, without a gap`, async ({ page }) => {
    for (const [width, height] of SIZES) {
      for (const [i, layer] of look.layers.entries()) {
        const only: TrackLook = {
          ...bare(look),
          sky: { top: NONE, low: NONE },
          landmark: { ...look.landmark, ...CLEAR },
          layers: [layer],
        };
        const seen = await page.evaluate(
          ([track, only, speed, width, height]) => {
            const { shot } = window as unknown as Window_;
            const scale = width / 24;
            const from = shot(track, only, 40, width, height).data;
            // Down there the layer is solid from edge to edge.
            const solid = (data: Uint8ClampedArray) => {
              const y = Math.floor(height * 0.7);
              let count = 0;
              for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] === 255) count++;
              return count;
            };
            const painted = (data: Uint8ClampedArray) => {
              let count = 0;
              for (let k = 3; k < data.length; k += 4) if (data[k]! > 0) count++;
              return count;
            };
            const wrong = [1, 60, 333, width - 50].map((shift) => {
              const { data } = shot(track, only, 40 + shift / speed / scale, width, height);
              let differ = 0;
              for (let y = 0; y < height; y++) {
                for (let x = 0; x < width - shift; x++) {
                  const [a, b] = [(y * width + x) * 4, (y * width + x + shift) * 4];
                  if (Math.abs(data[a + 3]! - from[b + 3]!) > 40) differ++;
                }
              }
              return { shift, differ, solid: solid(data) };
            });
            return { wrong, painted: painted(from) };
          },
          [track, only, layer.speed, width, height] as const,
        );
        expect(seen.painted, `layer ${i}`).toBeGreaterThan(1000);
        for (const { shift, differ, solid } of seen.wrong) {
          const note = `layer ${i} at ${width}, ${shift} px on`;
          expect(differ, note).toBeLessThan(20);
          if (layer.shape !== 'clouds' && layer.shape !== 'stars') expect(solid, note).toBe(width);
        }
      }
    }
  });

  test(`R18 race: the ${look.landmark.kind} of ${track.id} is in sight and clear of the HUD from start to finish`, async ({
    page,
  }) => {
    for (const [width, height] of [...SIZES, [568, 320]] as const) {
      for (const share of [0, 0.5, 1]) {
        const seen = await page.evaluate(
          ([track, look, without, x_m, width, height, hud]) => {
            const { shot } = window as unknown as Window_;
            const a = shot(track, look, x_m, width, height).data;
            const b = shot(track, without, x_m, width, height).data;
            const xs: number[] = [];
            let behindHud = 0;
            for (let i = 0; i < a.length; i += 4) {
              const apart = Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!);
              if (apart <= 30) continue;
              const [x, y] = [(i / 4) % width, Math.floor(i / 4 / width)];
              xs.push(x);
              if (y < hud.bottom && Math.abs(x + 0.5 - width / 2) < hud.width / 2) behindHud++;
            }
            return { behindHud, count: xs.length, left: xs.reduce((m, x) => Math.min(m, x), width), right: xs.reduce((m, x) => Math.max(m, x), 0) };
          },
          [track, look, { ...look, landmark: { ...look.landmark, ...CLEAR } }, share * track.length_m, width, height, HUD] as const,
        );
        const note = `${share} of the way at ${width}`;
        // As much as a square of a tenth of the height, whole and right of the car.
        expect(seen.count, note).toBeGreaterThan((height * 0.1) ** 2);
        expect(seen.left, note).toBeGreaterThan(width / 3);
        expect(seen.right, note).toBeLessThan(width - 1);
        expect(seen.behindHud, note).toBe(0);
      }
    }
  });

  test(`R18 race: the ${look.landmark.kind} of ${track.id} is not cut off at the right of a narrow window`, async ({
    page,
  }) => {
    const [width, height] = [390, 844];
    const only: TrackLook = {
      ...bare(look),
      sky: { top: NONE, low: NONE },
      layers: [],
      landmark: { ...look.landmark, over: 0 },
    };
    // Down to where a castle's own peak begins, which may run off the screen like any hill.
    const right = await page.evaluate(
      ([track, only, width, height]) => {
        const { data } = (window as unknown as Window_).shot(track, only, 0, width, height);
        let right = 0;
        for (let i = 0; i < width * Math.floor(height * 0.36); i++) {
          if (data[i * 4 + 3]! > 0) right = Math.max(right, i % width);
        }
        return right;
      },
      [track, only, width, height] as const,
    );
    expect(right).toBeGreaterThan(width / 2);
    expect(right).toBeLessThan(width - 1);
  });

  test(`R18 race: the soil of ${track.id} starts in the middle of the surface`, async ({ page }) => {
    for (const [width, height] of SIZES) {
      const [upper, lower] = await page.evaluate(
        ([track, look, width, height]) => {
          const { shot, drawing } = window as unknown as Window_;
          const { data, ground, camera } = shot(track, look, 65, width, height);
          const x = Math.floor(width / 2);
          const line = (camera.top_m - drawing.groundAt(ground, (x + 0.5) / camera.scale + camera.left_m)) * camera.scale;
          return [0.07, 0.23].map((deep_m) => data[(Math.floor(line + deep_m * camera.scale) * width + x) * 4 + 3]);
        },
        // Nothing else is painted, so the soil under the surface shows.
        [track, {
          ...bare(look), soil: look.soil, layers: [], sky: { top: NONE, low: NONE },
          landmark: { ...look.landmark, ...CLEAR },
        }, width, height] as const,
      );
      expect(upper, `${width}`).toBe(0);
      expect(lower, `${width}`).toBe(255);
    }
  });

  test(`R18 race: the ground of ${track.id} has its surface on the line, soil and a dark bottom`, async ({
    page,
  }) => {
    const lookAt = (width: number, height: number, x_m: number) =>
      page.evaluate(
        ([track, look, x_m, width, height]) => {
          const { data, ground, camera } = (window as unknown as Window_).shot(track, look, x_m, width, height);
          const { groundAt } = (window as unknown as Window_).drawing;
          // Between two distance marks.
          return [5, 13, 17].map((dx) => {
            const x = Math.round((Math.floor(x_m / 10) * 10 + dx - camera.left_m) * camera.scale);
            const line = (camera.top_m - groundAt(ground, (x + 0.5) / camera.scale + camera.left_m)) * camera.scale;
            const at = (y: number) => {
              const i = (Math.floor(y) * width + x) * 4;
              return [...data.slice(i, i + 3)];
            };
            const m = camera.scale;
            return { over: at(line - 2), under: at(line + 1.5), surface: at(line + 0.16 * m), soil: at(line + 0.42 * m), bottom: at(height - 1) };
          });
        },
        [track, look, x_m, width, height] as const,
      );
    for (const [width, height] of SIZES) {
      // On the cliffs the ground drops 2.5 m at 125 m: what is sampled as soil lies in the dark band there.
      for (const x_m of [16, 65, track.id === 'cliffs' ? 155 : 125]) {
        for (const { over, under, surface, soil, bottom } of await lookAt(width, height, x_m)) {
          const note = `${x_m} m at ${width}`;
          expect(over, note).not.toEqual(rgb(look.turf.light));
          expect(under, note).toEqual(rgb(look.turf.light));
          expect(surface, note).toEqual(rgb(look.turf.base));
          expect(soil, note).toEqual(rgb(look.soil));
          expect(light(bottom), note).toBeLessThan(light(soil) - 30);
        }
      }
    }
  });
}

/** Keeps the harness honest: a page that draws nothing would pass some of the above. */
test('R18 race: the tracks look different', async ({ page }: { page: Page }) => {
  const colours = await page.evaluate(
    (tracks) =>
      tracks.map(([track, look]) => {
        const { data } = (window as unknown as Window_).shot(track, look, 65, 863, 360);
        return [...data.slice(0, 3)].join();
      }),
    TRACKS.map((track) => [track, lookOf(track.id)] as const),
  );
  expect(new Set(colours).size).toBe(TRACKS.length);
});
