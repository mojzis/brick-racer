/** The middle computer car of the cliffs is their reference build, so its 20 rides (C10) run only here. */
import { expect } from 'vitest';
import { COMPUTER_CARS } from '../src/data/computer-cars';
import { CLIFFS } from '../src/data/tracks';
import { CLIFFS_REF } from './cars';
import { sweepRivals } from './ride-rivals-sweep';

sweepRivals(CLIFFS, 'C10 R12 R11 R13 slow, middle = the reference build and fast finish 20 of 20 rides of the cliffs track, 3 s apart', () => {
  const byPlace = (parts: readonly { x: number; y: number }[]) => [...parts].sort((a, b) => a.x - b.x || a.y - b.y);
  expect(byPlace(COMPUTER_CARS.cliffs![1]!.parts)).toEqual(byPlace(CLIFFS_REF.parts));
});
