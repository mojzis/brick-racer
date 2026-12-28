/**
 * What stands behind a track: the sky, layers that scroll slower than the ground, and the
 * landmark. Sizes are shares of the screen's height, so nothing is squashed on a wide screen.
 */
import { balloon, lighthouse, volcano } from './bird-landmarks';
import type { Camera } from './camera';
import type { Layer, TrackLook } from './track-look';

type Ctx = CanvasRenderingContext2D;

/** Where the landmark stands at the start and at the finish, as shares of the width: right of the HUD. */
const LANDMARK_X = { start: 0.8, finish: 0.72 };
/** How far each reaches to the right of its middle, of the castle without its peak. */
const LANDMARK_REACH = { sun: 0.19, castle: 0.13, crane: 0.35, arch: 0.2, cliff: 0.2, planet: 0.18, lighthouse: 0.19, volcano: 0.35, balloon: 0.14 } as const;
/** Width of the lit rim. */
const RIM = 0.01;
/** Below this the nearest layer is solid. */
const FOOT = 0.66;

/** One tone per band: the steps are too small to see. */
const SKY_BANDS = 40;
/** The same for the haze under the nearest layer. */
const HAZE_BANDS = 24;

/** Between two `#rrggbb` colours. */
function mix(from: string, to: string, share: number): string {
  const [a, b] = [from, to].map((colour) => Number.parseInt(colour.slice(1), 16)) as [number, number];
  let mixed = 0;
  for (const shift of [16, 8, 0]) {
    const [x, y] = [(a >> shift) & 255, (b >> shift) & 255];
    mixed |= Math.round(x + (y - x) * share) << shift;
  }
  return `#${mixed.toString(16).padStart(6, '0')}`;
}

/**
 * From the top tone to the one at the horizon. Plain bands and no canvas gradient: without a
 * GPU a gradient over the whole screen takes longer than all the rest of a frame.
 */
export function fillSky(
  ctx: Ctx,
  width: number,
  height: number,
  { top, low }: TrackLook['sky'],
  bottom = height,
): void {
  const band = (height * FOOT) / SKY_BANDS;
  for (let i = 0; i < SKY_BANDS; i++) {
    ctx.fillStyle = top.startsWith('#') ? mix(top, low, i / (SKY_BANDS - 1)) : top;
    // A little into the next one, which then covers it: no seam.
    const y = i * band;
    ctx.fillRect(0, y, width, i === SKY_BANDS - 1 ? bottom - y : band + 1);
  }
}

/** From the nearest layer's tone at its foot to the haze at the bottom, in bands like the sky. */
function fillHaze(ctx: Ctx, width: number, height: number, from: string, haze: string): void {
  const top = height * FOOT;
  const band = (height - top) / HAZE_BANDS;
  for (let i = 0; i < HAZE_BANDS; i++) {
    ctx.fillStyle = from.startsWith('#') ? mix(from, haze, i / (HAZE_BANDS - 1)) : from;
    ctx.fillRect(0, top + i * band, width, band + 1);
  }
}

/** `progress` is the share of the track that lies behind the car. */
export function drawBackdrop(
  ctx: Ctx,
  width: number,
  height: number,
  camera: Camera,
  look: TrackLook,
  progress: number,
): void {
  const { landmark, layers } = look;
  // Down there only the nearest solid layer shows: nothing is painted to be covered again.
  const nearest = layers.findLast((layer) => SHAPES[layer.shape].solid);
  fillSky(ctx, width, height, look.sky, nearest ? height * FOOT + 1 : height);
  const share = Math.min(Math.max(progress, 0), 1);
  const x = Math.min(
    width * (LANDMARK_X.start + (LANDMARK_X.finish - LANDMARK_X.start) * share),
    // In a narrow window it stays whole and may lie behind the HUD.
    width - LANDMARK_REACH[landmark.kind] * height,
  );
  for (let i = 0; i <= layers.length; i++) {
    if (i === landmark.over) LANDMARKS[landmark.kind](ctx, x, height, landmark);
    if (i < layers.length) drawLayer(ctx, width, height, camera, layers[i]!);
    if (nearest && layers[i] === nearest) {
      if (look.haze) fillHaze(ctx, width, height, nearest.base, look.haze);
      else ctx.fillRect(0, height * FOOT, width, height);
    }
  }
}

/** A value that repeats along the layer: the same thing has the same shape in every frame. */
const vary = (values: readonly number[], i: number): number =>
  values[((i % values.length) + values.length) % values.length]!;

/**
 * Fills thing number `i`, its middle at `x`, in the colour that is set; `u` is the screen's
 * height. Simple shapes one by one: without a GPU one path of them all takes longer.
 */
type Shape = {
  /** Between the middles of two neighbours. */
  gap: number;
  /** No thing reaches farther than this from its middle. */
  reach: number;
  /** Stands on the ground: nothing shows under it. */
  solid: boolean;
  /** Too small for a rim: only in the light tone. */
  flat?: true;
  fill(ctx: Ctx, i: number, x: number, top: number, u: number): void;
};

const disc = (ctx: Ctx, x: number, y: number, r: number) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
};

const tyre = (ctx: Ctx, x: number, y: number, r: number) => {
  ctx.beginPath();
  ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = r * 0.56;
  ctx.stroke();
};

/** Flat at the top and at the bottom, each with its half width. */
const slab = (ctx: Ctx, x: number, top: number, narrow: number, foot: number, wide: number) => {
  ctx.beginPath();
  ctx.moveTo(x - narrow, top);
  ctx.lineTo(x + narrow, top);
  ctx.lineTo(x + wide, foot);
  ctx.lineTo(x - wide, foot);
  ctx.fill();
};

/** The part of a circle above `foot`; its middle lies below that. */
const dome = (ctx: Ctx, x: number, crest: number, r: number, foot: number) => {
  const y = crest + r;
  const from = Math.asin(Math.min(1, (y - foot) / r));
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI + from, 2 * Math.PI - from);
  ctx.fill();
};

const SHAPES: Record<Layer['shape'], Shape> = {
  clouds: {
    gap: 0.85,
    reach: 0.25,
    solid: false,
    fill(ctx, i, x, top, u) {
      const size = u * vary([0.055, 0.04, 0.048], i);
      const y = top + u * vary([0.06, 0.16, 0.1, 0.2], i);
      disc(ctx, x - size * 1.5, y, size * 0.75);
      disc(ctx, x - size * 0.2, y - size * 0.35, size * 1.1);
      disc(ctx, x + size * 1.4, y, size * 0.8);
      ctx.fillRect(x - size * 1.5, y, size * 2.9, size * 0.75);
    },
  },
  round: {
    gap: 0.65,
    reach: 0.6,
    solid: true,
    fill(ctx, i, x, top, u) {
      const r = u * vary([0.55, 0.38, 0.46], i);
      dome(ctx, x, top + u * vary([0, 0.07, 0.03, 0.09], i), r, u * (FOOT + 0.02));
    },
  },
  trees: {
    gap: 0.55,
    reach: 0.6,
    solid: true,
    fill(ctx, i, x, top, u) {
      const r = u * vary([0.5, 0.42], i);
      const crest = top + u * vary([0.07, 0.1, 0.085], i);
      dome(ctx, x, crest, r, u * (FOOT + 0.02));
      const size = u * vary([0.035, 0.028, 0.04], i);
      for (const [dx, by] of vary([0, 1], i) ? TREES.two : TREES.one) {
        const at = x + dx * u;
        ctx.fillRect(at - size * 0.16, crest - size * 0.4, size * 0.32, size * 1.6);
        disc(ctx, at, crest - size * by, size);
      }
    },
  },
  peaks: {
    gap: 0.46,
    reach: 0.6,
    solid: true,
    fill(ctx, i, x, top, u) {
      const y = top + u * vary([0, 0.1, 0.04, 0.12, 0.07], i);
      const [foot, half] = [u * (FOOT + 0.02), u * vary([0.5, 0.36, 0.42], i)];
      ctx.beginPath();
      ctx.moveTo(x - half, foot);
      ctx.lineTo(x - half * 0.36, y + (foot - y) * 0.3);
      ctx.lineTo(x - half * 0.22, y + (foot - y) * 0.27);
      ctx.lineTo(x, y);
      ctx.lineTo(x + half * 0.3, y + (foot - y) * 0.36);
      ctx.lineTo(x + half * 0.42, y + (foot - y) * 0.38);
      ctx.lineTo(x + half, foot);
      ctx.fill();
    },
  },
  heaps: {
    gap: 0.44,
    reach: 0.32,
    solid: true,
    fill(ctx, i, x, top, u) {
      const foot = u * (FOOT + 0.02);
      // Crates of falling size on one another, and a tyre leaning on them.
      const tall = foot - top;
      const crates = vary([3, 1, 2], i);
      const side = tall / 3;
      for (let level = 0; level < crates; level++) {
        const w = side * vary([1.7, 1.2, 1.4], i + level);
        const y = foot - side * (level + 1);
        ctx.fillRect(x - w / 2 + side * vary([0, 0.25, -0.2], i + level), y, w, side + 1);
      }
      const r = side * 0.55;
      tyre(ctx, x + side * 1.35, foot - r * 1.1, r);
      tyre(ctx, x - side * 1.45, foot - r * 0.9, r * 1.1);
      if (crates === 1) tyre(ctx, x, foot - side - r * 0.9, r);
    },
  },
  mesas: {
    gap: 0.62,
    reach: 0.4,
    solid: true,
    fill(ctx, i, x, top, u) {
      const foot = u * (FOOT + 0.02);
      const y = top + u * vary([0, 0.09, 0.04, 0.12, 0.02], i);
      const half = u * vary([0.2, 0.13, 0.07, 0.17], i);
      // A steep block with a flat top on a skirt of rubble.
      const shelf = y + (foot - y) * 0.55;
      slab(ctx, x, y, half, shelf + 1, half * 1.12);
      slab(ctx, x, shelf, half * 1.2, foot, half * 1.2 + (foot - shelf) * 1.1);
    },
  },
  crags: {
    gap: 0.5,
    reach: 0.4,
    solid: true,
    fill(ctx, i, x, top, u) {
      const foot = u * (FOOT + 0.02);
      const y = top + u * vary([0, 0.11, 0.05, 0.14, 0.02], i);
      const half = u * vary([0.09, 0.07, 0.1], i);
      const side = vary([1, -1, 1, 1, -1], i);
      // A tall rock with a slanting top, a lower one leaning on it, and rubble at their feet.
      const rock = (at: number, crest: number, wide: number) => {
        ctx.beginPath();
        ctx.moveTo(at - side * wide * 0.7, crest);
        ctx.lineTo(at + side * wide * 0.45, crest + wide * 0.5);
        ctx.lineTo(at + side * wide * 0.95, crest + (foot - crest) * 0.45);
        ctx.lineTo(at + side * wide * 1.15, foot);
        ctx.lineTo(at - side * wide * 1.15, foot);
        ctx.fill();
      };
      rock(x, y, half);
      rock(x + side * half * 1.5, y + (foot - y) * 0.42, half * 0.85);
      slab(ctx, x, y + (foot - y) * 0.8, half * 1.5, foot, half * 3);
    },
  },
  stars: {
    gap: 0.45,
    reach: 0.24,
    solid: false,
    flat: true,
    fill(ctx, i, x, top, u) {
      const y = top + u * vary([0.12, 0.05, 0.2, 0.09, 0.16], i);
      const r = u * vary([0.026, 0.018, 0.022], i);
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const [at, far] = [(k * Math.PI) / 4, k % 2 ? r * 0.3 : r];
        ctx.lineTo(x + Math.sin(at) * far, y - Math.cos(at) * far);
      }
      ctx.fill();
      for (const [dx, dy, size] of SMALL_STARS) disc(ctx, x + dx * u, top + dy * u, size * u);
    },
  },
  sea: {
    gap: 0.5,
    reach: 0.27,
    solid: true,
    fill(ctx, i, x, top, u) {
      const y = top + u * 0.05;
      ctx.fillRect(x - u * 0.26, y, u * 0.52, u * (FOOT + 0.02) - y);
      // Every second piece has a boat on it, with its sail up.
      if (!vary([1, 0, 1, 0, 0], i)) return;
      slab(ctx, x, y - u * 0.014, u * 0.05, y + u * 0.012, u * 0.034);
      ctx.beginPath();
      ctx.moveTo(x - u * 0.008, y - u * 0.02);
      ctx.lineTo(x - u * 0.008, y - u * vary([0.1, 0.075], i));
      ctx.lineTo(x + u * 0.045, y - u * 0.02);
      ctx.fill();
    },
  },
  palms: {
    gap: 0.6,
    reach: 0.65,
    solid: true,
    fill(ctx, i, x, top, u) {
      const crest = top + u * vary([0.092, 0.122, 0.1], i);
      dome(ctx, x, crest, u * vary([0.6, 0.48], i), u * (FOOT + 0.02));
      const lean = vary([1, -1, 1], i) * u;
      const [tall, size] = [u * vary([0.15, 0.11, 0.13], i), u * vary([0.06, 0.048, 0.055], i)];
      const [headX, headY] = [x + lean * 0.05, crest - tall];
      slab(ctx, x, crest - 1, u * 0.008, crest + u * 0.02, u * 0.014);
      ctx.beginPath();
      ctx.moveTo(x - u * 0.009, crest + u * 0.01);
      ctx.quadraticCurveTo(x, crest - tall * 0.6, headX, headY);
      ctx.quadraticCurveTo(x + u * 0.018, crest - tall * 0.5, x + u * 0.011, crest + u * 0.01);
      ctx.fill();
      // Leaves that hang over at their ends.
      for (const [dx, dy] of PALM_LEAVES) {
        ctx.beginPath();
        ctx.moveTo(headX, headY - size * 0.12);
        ctx.quadraticCurveTo(headX + dx * size * 0.6, headY + (dy - 0.75) * size, headX + dx * size, headY + dy * size);
        ctx.quadraticCurveTo(headX + dx * size * 0.5, headY + (dy - 0.3) * size, headX, headY + size * 0.14);
        ctx.fill();
      }
    },
  },
  craters: {
    gap: 0.86,
    reach: 0.55,
    solid: true,
    fill(ctx, i, x, top, u) {
      const foot = u * (FOOT + 0.02);
      const y = top + u * vary([0, 0.05, 0.02, 0.06], i);
      const half = u * vary([0.25, 0.16, 0.21], i);
      const tall = foot - y;
      // The two sides of the rim, steep inside, and the floor between them.
      for (const [side, crest] of [[-1, y], [1, y + tall * 0.12]] as const) {
        ctx.beginPath();
        ctx.moveTo(x + side * half, crest);
        ctx.lineTo(x + side * half * 0.88, crest);
        ctx.lineTo(x + side * half * 0.68, y + tall * 0.42);
        ctx.lineTo(x + side * half * 0.68, foot);
        ctx.lineTo(x + side * (half + tall * 1.15), foot);
        ctx.fill();
      }
      ctx.fillRect(x - half * 0.7, y + tall * 0.42, half * 1.4, tall * 0.58);
    },
  },
};

/** Places and sizes of the small stars around a big one. */
const SMALL_STARS = [
  [-0.17, 0.02, 0.006], [-0.08, 0.16, 0.0045], [0.07, 0.07, 0.0045], [0.13, 0.2, 0.006], [0.2, 0.1, 0.0045],
  [-0.2, 0.25, 0.0045], [0.02, 0.27, 0.006],
] as const;

/** Where the leaves of a palm end, from its head. */
const PALM_LEAVES = [[-1.2, 0.45], [-0.95, -0.25], [0.95, -0.25], [1.2, 0.45], [0.25, 0.7]] as const;

/** Middles and heights over the crest of the trees on one hill. */
const TREES = {
  one: [[0.02, 1.2]],
  two: [[-0.03, 1.1], [0.06, 0.8]],
} as const;

function drawLayer(ctx: Ctx, width: number, height: number, camera: Camera, layer: Layer): void {
  const { gap, reach, flat, fill } = SHAPES[layer.shape];
  const [step, around] = [gap * height, (reach + RIM) * height];
  const scroll = camera.left_m * camera.scale * layer.speed;
  const first = Math.ceil((scroll - around) / step);
  const last = Math.floor((scroll + width + around) / step);
  // All in the light tone, then all once more a little to the lower right.
  for (const [colour, shift] of [[layer.light, 0], [layer.base, RIM * height]] as const) {
    if (flat && shift) return;
    ctx.fillStyle = colour;
    for (let i = first; i <= last; i++) {
      fill(ctx, i, i * step - scroll + shift, layer.top * height + shift, height);
    }
  }
}

type Landmark = (ctx: Ctx, x: number, u: number, colours: TrackLook['landmark']) => void;

const LANDMARKS: Record<TrackLook['landmark']['kind'], Landmark> = {
  lighthouse: (ctx, x, u, colours) => lighthouse(ctx, x, u, FOOT + 0.02, colours),
  volcano: (ctx, x, u, colours) => volcano(ctx, x, u, FOOT + 0.02, colours),
  balloon: (ctx, x, u, colours) => balloon(ctx, x, u, FOOT + 0.02, colours),

  sun(ctx, x, u, { light, base, shade }) {
    const [y, r] = [u * 0.24, u * 0.12];
    ctx.fillStyle = light;
    // Twelve short rays.
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const at = (i * Math.PI) / 6;
      const ray = (turn: number, far: number) =>
        [x + Math.cos(at + turn) * r * far, y + Math.sin(at + turn) * r * far] as const;
      ctx.moveTo(...ray(-0.13, 1.14));
      ctx.lineTo(...ray(0, 1.5));
      ctx.lineTo(...ray(0.13, 1.14));
      ctx.closePath();
    }
    ctx.fill();
    for (const [colour, shift, size] of [[shade, 0, 1], [base, -0.05, 0.93], [light, -0.42, 0.24]] as const) {
      ctx.fillStyle = colour;
      disc(ctx, x + shift * r, y + shift * r, r * size);
    }
  },

  castle(ctx, x, u, { light, base, shade }) {
    const top = u * 0.37;
    // Its own peak, the right side in the shade.
    const half = u * 0.36;
    const foot = u * (FOOT + 0.02);
    for (const [colour, to] of [[base, -half], [shade, half]] as const) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(x + to, foot);
      ctx.lineTo(x + Math.sign(to) * u * 0.11, top);
      ctx.lineTo(x, top);
      ctx.lineTo(x + (to > 0 ? -1 : 1) * u * 0.02, foot);
      ctx.fill();
    }
    /** Walls with the light on their left. */
    const wall = (left: number, y: number, w: number, h: number) => {
      ctx.fillStyle = base;
      ctx.fillRect(x + left * u, y, w * u, h);
      ctx.fillStyle = light;
      ctx.fillRect(x + left * u, y, w * u * 0.35, h);
      ctx.fillStyle = shade;
      ctx.fillRect(x + (left + w * 0.8) * u, y, w * u * 0.2, h);
    };
    const teeth = (left: number, y: number, w: number, count: number) => {
      const side = w / (2 * count - 1);
      for (let i = 0; i < count; i++) wall(left + 2 * i * side, y - side * u, side, side * u * 1.05);
    };
    const roof = (left: number, y: number, w: number) => {
      for (const [colour, from] of [[light, 0], [shade, 0.5]] as const) {
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.moveTo(x + (left + w / 2) * u, y - w * u * 1.1);
        ctx.lineTo(x + (left + w * (from ? 1.12 : 0.5)) * u, y);
        ctx.lineTo(x + (left + w * (from ? 0.5 : -0.12)) * u, y);
        ctx.fill();
      }
    };
    wall(-0.045, top - u * 0.13, 0.09, u * 0.14);
    teeth(-0.052, top - u * 0.13, 0.104, 4);
    wall(-0.1, top - u * 0.06, 0.2, u * 0.065);
    teeth(-0.1, top - u * 0.06, 0.2, 7);
    for (const left of [-0.12, 0.075]) {
      wall(left, top - u * 0.11, 0.045, u * 0.115);
      roof(left, top - u * 0.11, 0.045);
    }
    // The gate.
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(x, top - u * 0.025, u * 0.017, Math.PI, 0);
    ctx.lineTo(x + u * 0.017, top + u * 0.004);
    ctx.lineTo(x - u * 0.017, top + u * 0.004);
    ctx.fill();
  },

  arch(ctx, x, u, { light, base, shade }) {
    const foot = u * (FOOT + 0.02);
    const [y, r, thick] = [u * 0.36, u * 0.12, u * 0.07];
    // A half ring on two legs: the sky shows through. The light first, the shade to the lower right.
    const arch = (colour: string, shift: number, thin: number, end = 2 * Math.PI) => {
      ctx.strokeStyle = ctx.fillStyle = colour;
      ctx.lineWidth = thin;
      ctx.beginPath();
      ctx.arc(x + shift, y + shift, r, Math.PI, end);
      ctx.stroke();
      for (const side of [-1, 1]) {
        const leg = x + side * r + shift;
        slab(ctx, leg, y + shift - 1, thin / 2, foot, thin * 0.75);
      }
    };
    arch(shade, u * 0.006, thick);
    // Only on the upper left: past that it would peep out on the shaded side.
    arch(light, -u * 0.006, thick * 0.86, 1.7 * Math.PI);
    arch(base, u * 0.002, thick * 0.78);
    // Layers of rock across the legs.
    ctx.fillStyle = shade;
    for (const [side, down] of [[-1, 0.05], [1, 0.09], [-1, 0.15], [1, 0.19]] as const) {
      ctx.fillRect(x + side * r - thick * 0.38, y + down * u, thick * 0.8, u * 0.008);
    }
  },

  cliff(ctx, x, u, { light, base, shade }) {
    // High enough to look over the big climb.
    const [top, foot] = [u * 0.1, u * (FOOT + 0.02)];
    const face = (colour: string, points: readonly (readonly [number, number])[]) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      for (const [dx, y] of points) ctx.lineTo(x + dx * u, y);
      ctx.fill();
    };
    // One big rock: its front in the light, its right side in the shade, a lower step on the left.
    face(shade, [[-0.1, top], [0.1, top + u * 0.02], [0.15, top + u * 0.16], [0.19, foot], [-0.12, foot]]);
    face(base, [[-0.11, top], [0.06, top + u * 0.012], [0.085, top + u * 0.15], [0.11, foot], [-0.14, foot]]);
    face(shade, [[-0.17, top + u * 0.2], [-0.09, top + u * 0.21], [-0.075, foot], [-0.19, foot]]);
    face(base, [[-0.175, top + u * 0.2], [-0.105, top + u * 0.21], [-0.095, foot], [-0.195, foot]]);
    // The lit upper edges.
    face(light, [[-0.112, top], [0.06, top + u * 0.012], [0.062, top + u * 0.026], [-0.113, top + u * 0.014]]);
    face(light, [[-0.176, top + u * 0.2], [-0.105, top + u * 0.21], [-0.104, top + u * 0.222], [-0.177, top + u * 0.212]]);
    // The waterfall, widening on its way down, with a darker strand in it and spray at its foot.
    face(light, [[-0.045, top + u * 0.004], [0.012, top + u * 0.008], [0.03, foot], [-0.06, foot]]);
    face(base, [[-0.022, top + u * 0.05], [-0.014, top + u * 0.05], [-0.012, top + u * 0.24], [-0.026, top + u * 0.24]]);
    face(base, [[-0.002, top + u * 0.13], [0.005, top + u * 0.13], [0.012, foot], [0.001, foot]]);
    ctx.fillStyle = light;
    for (const [dx, up, r] of [[-0.075, 0.13, 0.026], [-0.03, 0.145, 0.034], [0.025, 0.135, 0.03], [0.06, 0.12, 0.022]] as const) {
      disc(ctx, x + dx * u, foot - up * u, r * u);
    }
  },

  planet(ctx, x, u, { light, base, shade }) {
    const [y, r] = [u * 0.23, u * 0.165];
    ctx.fillStyle = shade;
    disc(ctx, x, y, r);
    // Lit from the upper left: the shade stays as a sickle on the lower right.
    ctx.fillStyle = base;
    disc(ctx, x - r * 0.08, y - r * 0.08, r * 0.885);
    // Clouds and land, all well inside.
    ctx.fillStyle = light;
    const patch = (dx: number, dy: number, wide: number, tall: number, turn: number) => {
      ctx.beginPath();
      ctx.ellipse(x + dx * r, y + dy * r, wide * r, tall * r, turn, 0, Math.PI * 2);
      ctx.fill();
    };
    patch(-0.4, -0.42, 0.3, 0.15, -0.5);
    patch(-0.18, -0.3, 0.2, 0.11, 0.2);
    patch(0.24, 0.08, 0.32, 0.13, -0.25);
    patch(0.02, 0.18, 0.2, 0.1, 0.1);
    patch(-0.5, 0.3, 0.17, 0.09, 0.35);
    patch(0.05, 0.62, 0.24, 0.08, -0.1);
  },

  crane(ctx, x, u, { light, base, shade }) {
    const [top, foot, w] = [u * 0.17, u * (FOOT + 0.02), u * 0.034];
    const lattice = (from: readonly [number, number], to: readonly [number, number], bays: number) => {
      const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
      const length = Math.hypot(dx, dy);
      // To the right of the way from one end to the other.
      const [sx, sy] = [(-dy / length) * w, (dx / length) * w];
      ctx.beginPath();
      for (let i = 0; i <= bays; i++) {
        const side = i % 2;
        ctx.lineTo(from[0] + (dx * i) / bays + sx * side, from[1] + (dy * i) / bays + sy * side);
      }
      ctx.strokeStyle = base;
      ctx.lineWidth = u * 0.007;
      ctx.stroke();
      for (const [colour, side] of [[shade, 1], [light, 0]] as const) {
        ctx.beginPath();
        ctx.moveTo(from[0] + sx * side, from[1] + sy * side);
        ctx.lineTo(to[0] + sx * side, to[1] + sy * side);
        ctx.strokeStyle = colour;
        ctx.lineWidth = u * 0.011;
        ctx.stroke();
      }
    };
    ctx.lineJoin = 'round';
    lattice([x - w / 2, foot], [x - w / 2, top], 12);
    // The jib to the right with its hook, a short arm with the counterweight to the left.
    lattice([x - u * 0.13, top], [x + u * 0.34, top], 11);
    ctx.lineWidth = u * 0.006;
    ctx.strokeStyle = shade;
    ctx.beginPath();
    ctx.moveTo(x - u * 0.12, top);
    ctx.lineTo(x, top - u * 0.075);
    ctx.lineTo(x + u * 0.27, top);
    ctx.moveTo(x + u * 0.24, top + w);
    ctx.lineTo(x + u * 0.24, top + u * 0.13);
    ctx.stroke();
    const box = (left: number, y: number, wide: number, tall: number) => {
      ctx.fillStyle = shade;
      ctx.fillRect(left, y, wide, tall);
      ctx.fillStyle = base;
      ctx.fillRect(left, y, wide * 0.82, tall * 0.82);
      ctx.fillStyle = light;
      ctx.fillRect(left, y, wide * 0.82, tall * 0.2);
    };
    box(x - u * 0.13, top + w * 0.6, u * 0.055, u * 0.06);
    box(x - u * 0.03, top + w * 0.4, u * 0.06, u * 0.055);
    box(x + u * 0.205, top + u * 0.13, u * 0.07, u * 0.055);
  },
};
