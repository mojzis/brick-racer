import { describe, expect, it } from 'vitest';
import { MEADOW } from '../src/data/tracks';
import { cameraAt, followed, followHeight, toScreen, toWorld } from '../src/render/camera';
import { botControls } from '../src/sim/bot';
import { createRace } from '../src/sim/race';
import { REF, UPGRADED } from './cars';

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
