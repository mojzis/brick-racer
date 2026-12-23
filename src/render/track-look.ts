/** How each track looks: colours and the shape of what stands far behind it. */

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

const MEADOW: TrackLook = {
  sky: '#9fd8f0',
  far: 'round',
  farColour: '#b9e3c6',
  soil: '#a9713f',
  turf: '#4ea64e',
  pebble: '#7a5230',
};

const LOOKS: Readonly<Record<string, TrackLook>> = {
  meadow: MEADOW,
  hills: {
    sky: '#f6d6a8',
    far: 'peak',
    farColour: '#b49ac9',
    soil: '#8d6a55',
    turf: '#c9a227',
    pebble: '#5f4638',
  },
  junkyard: {
    sky: '#c3c9cf',
    far: 'junk',
    farColour: '#98928a',
    soil: '#55565c',
    turf: '#b4602c',
    pebble: '#c9ced8',
  },
};

export const lookOf = (trackId: string): TrackLook =>
  Object.hasOwn(LOOKS, trackId) ? LOOKS[trackId]! : MEADOW;
