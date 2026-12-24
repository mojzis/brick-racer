/** How each track looks: its colours, and what stands far behind it. */
import type { View } from './camera';
import { PALETTE } from './palette';

/** Lit from the top left: `light` is the rim on that side. */
export interface Lit {
  light: string;
  base: string;
}

export interface Layer extends Lit {
  shape: 'clouds' | 'round' | 'trees' | 'peaks' | 'heaps' | 'mesas' | 'crags' | 'stars' | 'craters';
  /** Share of the ground's pace at which it scrolls: 0 stands still. */
  speed: number;
  /** Height of its highest point on the screen, 0 = top, 1 = bottom. */
  top: number;
}

/** A puff: a light disc on a darker one. */
export interface Dust {
  light: string;
  shade: string;
}

export interface TrackLook {
  sky: { top: string; low: string };
  /** From the farthest to the nearest. */
  layers: readonly Layer[];
  /** Below the nearest layer it fades to this, so that a gap looks deep; absent = one tone. */
  haze?: string;
  landmark: Lit & {
    kind: 'sun' | 'castle' | 'crane' | 'arch' | 'cliff' | 'planet';
    shade: string;
    /** How many of the layers it stands in front of. */
    over: number;
  };
  turf: Lit & { shade: string };
  soil: string;
  /** The band at the bottom of the screen. */
  deep: string;
  pebble: Lit;
  dust: Dust;
  /** Absent = 24 m across, and room for the upright car. */
  view?: View;
  /** Metres of height the picture on the track's card shows, at least; absent = 4. */
  card_m?: number;
}

const { meadow, hills, junkyard, canyon, cliffs, moon } = PALETTE;

const MEADOW: TrackLook = {
  ...meadow,
  layers: [
    { shape: 'clouds', speed: 0.08, top: 0.1, ...meadow.cloud },
    { shape: 'round', speed: 0.14, top: 0.4, ...meadow.far },
    { shape: 'trees', speed: 0.32, top: 0.5, ...meadow.near },
  ],
  landmark: { kind: 'sun', over: 1, ...meadow.landmark },
};

const HILLS: TrackLook = {
  ...hills,
  layers: [
    { shape: 'clouds', speed: 0.08, top: 0.08, ...hills.cloud },
    { shape: 'peaks', speed: 0.14, top: 0.32, ...hills.far },
    { shape: 'peaks', speed: 0.32, top: 0.48, ...hills.near },
  ],
  landmark: { kind: 'castle', over: 2, ...hills.landmark },
};

const JUNKYARD: TrackLook = {
  ...junkyard,
  layers: [
    { shape: 'heaps', speed: 0.12, top: 0.4, ...junkyard.far },
    { shape: 'heaps', speed: 0.32, top: 0.5, ...junkyard.near },
  ],
  landmark: { kind: 'crane', over: 1, ...junkyard.landmark },
};

const CANYON: TrackLook = {
  ...canyon,
  layers: [
    { shape: 'clouds', speed: 0.08, top: 0.08, ...canyon.cloud },
    { shape: 'mesas', speed: 0.14, top: 0.33, ...canyon.far },
    { shape: 'mesas', speed: 0.32, top: 0.5, ...canyon.near },
  ],
  landmark: { kind: 'arch', over: 2, ...canyon.landmark },
};

const CLIFFS: TrackLook = {
  ...cliffs,
  layers: [
    { shape: 'clouds', speed: 0.08, top: 0.08, ...cliffs.cloud },
    { shape: 'crags', speed: 0.14, top: 0.3, ...cliffs.far },
    { shape: 'crags', speed: 0.32, top: 0.48, ...cliffs.near },
  ],
  landmark: { kind: 'cliff', over: 2, ...cliffs.landmark },
  // Its climbs are up to 36 degrees steep.
  view: { lean_rad: 0.7 },
};

const MOON: TrackLook = {
  ...moon,
  layers: [
    { shape: 'stars', speed: 0.03, top: 0.03, ...moon.star },
    { shape: 'craters', speed: 0.12, top: 0.47, ...moon.far },
    { shape: 'craters', speed: 0.3, top: 0.55, ...moon.near },
  ],
  landmark: { kind: 'planet', over: 1, ...moon.landmark },
  // From the top of a jump the ground ahead is still in sight.
  view: { least_m: 36 },
  // Its craters are wide and shallow; on a card that squeezes 500 m together they would be shafts.
  card_m: 16,
};

const LOOKS: Readonly<Record<string, TrackLook>> = {
  meadow: MEADOW,
  hills: HILLS,
  junkyard: JUNKYARD,
  canyon: CANYON,
  cliffs: CLIFFS,
  moon: MOON,
};

export const lookOf = (trackId: string): TrackLook =>
  Object.hasOwn(LOOKS, trackId) ? LOOKS[trackId]! : MEADOW;
