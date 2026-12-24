/** R12: a distance sign that has to make way for the HUD never sinks into a climb. */
import { describe, expect, it } from 'vitest';
import { CLIFFS, HILLS } from '../src/data/tracks';
import { cameraAt, followHeight, metresAcross, toScreen, type Camera } from '../src/render/camera';
import { hasRoom, markSize, signTop } from '../src/render/draw-ground';
import { groundAt, groundToDraw } from '../src/render/ground-line';
import { reachOf, seatOf } from '../src/render/race-view';
import { lookOf } from '../src/render/track-look';
import { createRace } from '../src/sim/race';
import { buildGround } from '../src/sim/terrain';
import { CLIFFS_REF } from './cars';

const SIZES = [[1280, 720], [863, 360], [568, 320]] as const;

/** Every sign on the screen at every 0.25 m of a slow drive along the whole track. */
function signs(track: typeof CLIFFS, [width, height]: readonly [number, number]) {
  const ground = groundToDraw(buildGround(track));
  const view = createRace({ blueprint: CLIFFS_REF, track }).view();
  const seat = seatOf(view);
  const over_m = seat.y_m - groundAt(ground, seat.x_m);
  const across_m = metresAcross(reachOf(view), width, height, lookOf(track.id).view);
  let height_m = seat.y_m;
  const seen: { at: number; drawn: boolean; slid: boolean; clear_m: number }[] = [];
  for (let gone_m = 0; gone_m <= track.length_m; gone_m += 0.25) {
    height_m = followHeight(height_m, groundAt(ground, seat.x_m + gone_m) + over_m);
    const camera = cameraAt(seat.x_m + gone_m, height_m, width, height, across_m);
    for (let at = 0; at < track.length_m; at += 10) {
      const x_m = seat.x_m + at;
      const foot = toScreen(camera, x_m, groundAt(ground, x_m));
      const size = markSize(camera.scale);
      if (foot.x < size || foot.x > width - size) continue;
      const slid = signTop(foot.y, camera.scale) > foot.y - 2.8 * camera.scale - size;
      seen.push({ at, drawn: hasRoom(ground, camera, x_m), slid, clear_m: clearance(ground, camera, x_m) });
    }
  }
  return seen;
}

/** Metres between the plate's lower edge and the highest ground under it, looked at every 5 cm. */
function clearance(ground: ReturnType<typeof groundToDraw>, camera: Camera, x_m: number): number {
  const { scale } = camera;
  const [size, edge] = [markSize(scale), Math.max(1.5, scale * 0.04)];
  const low = signTop(toScreen(camera, x_m, groundAt(ground, x_m)).y, scale) + size + edge;
  const half_m = (size + edge) / scale;
  let least = Infinity;
  for (let aside = -half_m; aside <= half_m; aside += 0.05) {
    least = Math.min(least, toScreen(camera, 0, groundAt(ground, x_m + aside)).y - low);
  }
  return least / scale;
}

describe.each(SIZES)('R12 signs on a climb at %i x %i', (...size) => {
  it('R12 no plate that was pushed down touches the ground, and there are some that would', () => {
    for (const track of [CLIFFS, HILLS]) {
      const slid = signs(track, size).filter((s) => s.slid);
      // The ground may bulge a little between the three points that are looked at.
      for (const { at, clear_m } of slid.filter((s) => s.drawn)) {
        expect(clear_m, `${track.id} ${at}`).toBeGreaterThan(0.25);
      }
      if (track === CLIFFS) expect(slid.some((s) => s.clear_m < 0)).toBe(true);
    }
  });

  it('R12 every sign of the cliffs is drawn at some time, and always at its own height', () => {
    const seen = signs(CLIFFS, size);
    for (let at = 0; at < CLIFFS.length_m; at += 10) {
      expect(seen.some((s) => s.at === at && s.drawn), `sign ${at}`).toBe(true);
    }
    expect(seen.every((s) => s.slid || s.drawn)).toBe(true);
  });
});
