import { VOLCANO } from '../src/data/bird-tracks';
import { expect } from 'vitest';
import { sweepTrack } from './track-sweep';

// Past the big climb and the first gap after it; hardly a random car has the motor for that.
sweepTrack(VOLCANO, ({ best_m }) => expect(best_m).toBeGreaterThan(230));
