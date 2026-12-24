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

/** How far a car reaches from the point the camera follows, metres. */
export interface Reach {
  behind_m: number;
  ahead_m: number;
  above_m: number;
  below_m: number;
}

/** What a track asks of the camera. */
export interface View {
  /** Metres across the screen, at least; absent = 24. */
  least_m?: number;
  /** The whole car stays on the screen while it leans this far either way; absent = upright. */
  lean_rad?: number;
}

/** Metres of track across the screen, at least. */
const WIDTH_M = 24;
/** Where the followed point sits, as shares of the screen from the left and the top. */
const AT = { x: 1 / 3, y: 0.55 };
/** How far the car may rise or sink before the camera follows: bumps don't shake it. */
const BAND_M = 1;
/**
 * Room around the car. Up and down it has to hold the band too, and below also the deepest dip of
 * the camera (`effects.ts`).
 */
const ROOM_M = { side: 0.5, above: 1.5, below: 1.75 };

/**
 * The height the camera looks at, given where it looked before: it moves only when the car
 * pushes against the band.
 */
export function followHeight(previous_m: number, car_m: number): number {
  return Math.min(Math.max(previous_m, car_m - BAND_M), car_m + BAND_M);
}

/**
 * The camera follows no car into a gap: the rim stays in the picture and the car drops out of it.
 * `ground_m` is the ground line under the car. Changes nothing for a car that is above it.
 */
export const stayAtGround = (height_m: number, ground_m: number): number =>
  Math.max(height_m, ground_m - BAND_M);

/** How far a car reaches at most while it leans up to `lean_rad` either way. */
function leaning(reach: Reach, lean_rad: number): Reach {
  const most = { ...reach };
  for (const angle of [-lean_rad, lean_rad]) {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    for (const x of [-reach.behind_m, reach.ahead_m]) {
      for (const y of [-reach.below_m, reach.above_m]) {
        const [right, up] = [x * cos - y * sin, x * sin + y * cos];
        most.behind_m = Math.max(most.behind_m, -right);
        most.ahead_m = Math.max(most.ahead_m, right);
        most.above_m = Math.max(most.above_m, up);
        most.below_m = Math.max(most.below_m, -up);
      }
    }
  }
  return most;
}

/** Metres across the screen with which the whole car is on it: what the track asks for, or more for a big car. */
export function metresAcross(
  upright: Reach,
  width: number,
  height: number,
  { least_m = WIDTH_M, lean_rad = 0 }: View = {},
): number {
  const ratio = width / height;
  const reach = leaning(upright, lean_rad);
  return Math.max(
    least_m,
    (reach.behind_m + ROOM_M.side) / AT.x,
    (reach.ahead_m + ROOM_M.side) / (1 - AT.x),
    ((reach.above_m + ROOM_M.above) * ratio) / AT.y,
    ((reach.below_m + ROOM_M.below) * ratio) / (1 - AT.y),
  );
}

export function cameraAt(
  x_m: number,
  height_m: number,
  width: number,
  height: number,
  across_m = WIDTH_M,
): Camera {
  const scale = width / across_m;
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
