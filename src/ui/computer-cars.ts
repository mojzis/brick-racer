/**
 * The computer cars of one race: in step with the player's car on screen, and a second, unseen
 * set that runs ahead, so that their ends are known when the player's run is over.
 */
import { COMPUTER_CARS } from '../data/computer-cars';
import type { Track } from '../data/tracks';
import { interpolate } from '../render/race-view';
import { botControls } from '../sim/bot';
import { createRace, type Race, type RaceView, type SimResult } from '../sim/race';

/** Steps the unseen cars take per frame, all together: the junkyard is known after 6 s. */
const AHEAD_PER_FRAME = 16;

/** Ends by track id, until the page closes: they depend on nothing the player does. */
const known = new Map<string, SimResult[]>();

export interface ComputerCars {
  /** One sim step of the cars on screen. */
  step(): void;
  /** A frame's share of working out the ends. */
  think(): void;
  /** The ends of all runs; finishes working them out, at once. */
  results(): readonly SimResult[];
  views(share: number): RaceView[];
}

const drive = (race: Race) => race.step(botControls(race.view()));

export function createComputerCars(track: Track): ComputerCars {
  const builds = COMPUTER_CARS[track.id]!;
  const start = () => builds.map((blueprint) => createRace({ blueprint, track }));
  const shown = start().map((race) => {
    const view = race.view();
    return { race, previous: view, current: view };
  });
  let ahead: Race[] = known.has(track.id) ? [] : start();

  function advance(steps: number): void {
    for (let left = steps; left > 0; left--) {
      const running = ahead.find((race) => !race.result);
      if (!running) break;
      drive(running);
    }
    if (ahead.length > 0 && ahead.every((race) => race.result)) {
      known.set(
        track.id,
        ahead.map((race) => race.result!),
      );
      ahead = [];
    }
  }

  return {
    step() {
      for (const car of shown) {
        car.previous = car.current;
        // A car whose run is over stays where it ended.
        if (car.race.result) continue;
        drive(car.race);
        car.current = car.race.view();
      }
    },
    think: () => advance(AHEAD_PER_FRAME),
    results() {
      advance(Infinity);
      return known.get(track.id)!;
    },
    views: (share) => shown.map((car) => interpolate(car.previous, car.current, share)),
  };
}
