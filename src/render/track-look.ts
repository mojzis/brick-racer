/** How each track looks: colours and the shape of what stands far behind it. */
import { PALETTE } from './palette';

export interface TrackLook {
  sky: string;
  /** Far behind: round hills, mountain peaks or heaps of junk. */
  far: 'round' | 'peak' | 'junk';
  farColour: string;
  soil: string;
  /** The top of the ground. */
  turf: string;
  pebble: string;
}

type LookColours = Record<'sky' | 'far' | 'soil' | 'turf' | 'pebble', string>;

const look = (far: TrackLook['far'], { far: farColour, ...colours }: LookColours): TrackLook => ({
  far,
  farColour,
  ...colours,
});

const MEADOW = look('round', PALETTE.meadow);

const LOOKS: Readonly<Record<string, TrackLook>> = {
  meadow: MEADOW,
  hills: look('peak', PALETTE.hills),
  junkyard: look('junk', PALETTE.junkyard),
};

export const lookOf = (trackId: string): TrackLook =>
  Object.hasOwn(LOOKS, trackId) ? LOOKS[trackId]! : MEADOW;
