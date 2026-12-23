/**
 * The only place that converts between world (metres, y up) and race screen (CSS px,
 * y down). Plain numbers in and out.
 */
export interface Camera {
  /** World point at the left and top edge of the screen. */
  left_m: number;
  top_m: number;
  /** CSS px per metre. */
  scale: number;
}

/** Metres of track across the screen. */
const WIDTH_M = 24;
/** Where the followed point sits, as shares of the screen from the left and the top. */
const AT = { x: 1 / 3, y: 0.55 };
/** How far the car may rise or sink before the camera follows: bumps don't shake it. */
const BAND_M = 1;

/**
 * The height the camera looks at, given where it looked before: it moves only when the car
 * pushes against the band.
 */
export function followHeight(previous_m: number, car_m: number): number {
  return Math.min(Math.max(previous_m, car_m - BAND_M), car_m + BAND_M);
}

export function cameraAt(x_m: number, height_m: number, width: number, height: number): Camera {
  const scale = width / WIDTH_M;
  return {
    scale,
    left_m: x_m - (width * AT.x) / scale,
    top_m: height_m + (height * AT.y) / scale,
  };
}

/** The world x that `cameraAt` was given. */
export const followed = (camera: Camera, width: number): number =>
  camera.left_m + (width * AT.x) / camera.scale;

export function toScreen(camera: Camera, x_m: number, y_m: number): { x: number; y: number } {
  return { x: (x_m - camera.left_m) * camera.scale, y: (camera.top_m - y_m) * camera.scale };
}

export function toWorld(camera: Camera, x: number, y: number): { x_m: number; y_m: number } {
  return { x_m: camera.left_m + x / camera.scale, y_m: camera.top_m - y / camera.scale };
}
