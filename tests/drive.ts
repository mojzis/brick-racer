/** Small helpers for tests that step a race by hand. */
import { PHYSICS } from '../src/data/physics';
import { PARTS, type PartId, type PartKind } from '../src/data/parts';
import { MEADOW, type Track } from '../src/data/tracks';
import type { Blueprint } from '../src/sim/geometry';
import { runBot } from '../src/sim/bot';
import { createRace, type Controls, type Race, type RaceView } from '../src/sim/race';
import { rideTrack } from '../src/sim/ride';
import { UPGRADED } from './cars';

export const GAS: Controls = { gas: true, brake: false, tilt: 0 };
export const IDLE: Controls = { gas: false, brake: false, tilt: 0 };

/** A test track without bumps, with a wall 3 m behind the spawn point. */
export function track(points: [number, number][], length_m = 250): Track {
  const bumps = { seed: 1, height_m: 0, spacing_m: 5, from_m: 0, to_m: 0 };
  return { id: 'test', points: [[-3, 0], ...points], wall_height_m: 8, length_m, bumps, features: [] };
}

export const seeds = [1, 2, 3, 4, 5, 6].map((seed) => ({
  ...MEADOW,
  bumps: { ...MEADOW.bumps, seed },
}));

/** 20 rides on a track, seeds 1 to 20. */
export const ridesOn = (on: Track) => Array.from({ length: 20 }, (_, i) => rideTrack(on, i + 1));

export function drive(race: Race, controls: Controls, seconds: number): RaceView {
  for (let i = 0; i < Math.round(seconds / PHYSICS.step_s); i++) race.step(controls);
  return race.view();
}

export function finish(race: Race, controls: Controls = GAS): RaceView {
  while (!race.result) race.step(controls);
  return race.view();
}

export const start = (blueprint: Blueprint, on: Track = MEADOW) =>
  createRace({ blueprint, track: on });

/** The lost parts as `id@x,y`, sorted. */
export function lost(blueprint: Blueprint, view: RaceView): string[] {
  return view.parts
    .filter((p) => !p.attached)
    .map((p) => `${p.id}@${blueprint.parts[p.index]!.x},${blueprint.parts[p.index]!.y}`)
    .sort();
}

/** Runs with another kind for a part: same mass, shape and motion, other rules. */
export const asBrick = <T>(id: PartId, run: () => T): T => asKind(id, 'brick', run);

export function asKind<T>(id: PartId, kind: PartKind, run: () => T): T {
  const part = PARTS[id] as { kind: PartKind };
  const before = part.kind;
  part.kind = kind;
  try {
    return run();
  } finally {
    part.kind = before;
  }
}

export const swap = (blueprint: Blueprint, from: PartId, to: PartId): Blueprint => ({
  parts: blueprint.parts.map((p) => (p.id === from ? { ...p, id: to } : p)),
});

export const add = (blueprint: Blueprint, ...parts: [PartId, number, number][]): Blueprint => ({
  parts: [...blueprint.parts, ...parts.map(([id, x, y]) => ({ id, x, y }))],
});

/** `UPGRADED` with other wheels, motor and battery. */
export const upgradedWith = (wheel: PartId, motor: PartId, battery: PartId): Blueprint =>
  swap(swap(swap(UPGRADED, 'wheel-t1', wheel), 'motor-t1', motor), 'battery-small', battery);

/** The seeds of the rides a car finishes, bot driver. */
export const finishedOf = (blueprint: Blueprint, rides: readonly Track[]): number[] =>
  rides.filter((ride) => runBot(blueprint, ride).finished).map((ride) => ride.bumps.seed);
