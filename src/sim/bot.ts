import { PHYSICS } from '../data/physics';
import type { Track } from '../data/tracks';
import type { Blueprint } from './geometry';
import { createRace, type Controls, type RaceView, type SimResult } from './race';
import { wrapAngle } from './stunts';

/** Full gas, tilting back towards level. */
export function botControls(view: RaceView): Controls {
  const lean = wrapAngle(view.angle_rad);
  const tilt = Math.abs(lean) <= PHYSICS.botDeadBand_rad ? 0 : lean > 0 ? -1 : 1;
  return { gas: true, brake: false, tilt };
}

export function runBot(blueprint: Blueprint, track: Track): SimResult {
  const race = createRace({ blueprint, track });
  while (!race.result) race.step(botControls(race.view()));
  return race.result;
}
