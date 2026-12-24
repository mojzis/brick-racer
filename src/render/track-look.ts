/** How each track looks: its colours, and what stands far behind it. */
import { PALETTE } from './palette';

/** Lit from the top left: `light` is the rim on that side. */
export interface Lit {
  light: string;
  base: string;
}

export interface Layer extends Lit {
  shape: 'clouds' | 'round' | 'trees' | 'peaks' | 'heaps' | 'mesas';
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
    kind: 'sun' | 'castle' | 'crane' | 'arch';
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
}

const { meadow, hills, junkyard, canyon } = PALETTE;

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

const LOOKS: Readonly<Record<string, TrackLook>> = {
  meadow: MEADOW,
  hills: HILLS,
  junkyard: JUNKYARD,
  canyon: CANYON,
};

export const lookOf = (trackId: string): TrackLook =>
  Object.hasOwn(LOOKS, trackId) ? LOOKS[trackId]! : MEADOW;
