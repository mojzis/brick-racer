/**
 * The computer cars of one race: in step with the player's car on screen, and a second, unseen
 * set that runs ahead, so that the place is known when the player's run is over.
 */
import { COMPUTER_CARS } from '../data/computer-cars';
import type { Track } from '../data/tracks';
import { decided, type Outcome } from '../game/place';
import { drawOrder } from '../render/draw-order';
import type { DrawnCar } from '../render/draw-race';
import { interpolate } from '../render/race-view';
import { botControls } from '../sim/bot';
import { createRace, type Race } from '../sim/race';

/** Steps the unseen cars take per frame, all together, in turns. */
const AHEAD_PER_FRAME = 16;

export interface ComputerCars {
  /** One sim step of the cars on screen. */
  step(): void;
  /** A frame's share of running the unseen cars ahead. */
  think(): void;
  /** What to rank the player's ended run against; runs each car only as far as that takes. */
  outcomes(player: Outcome): Outcome[];
  cars(share: number): DrawnCar[];
}

const drive = (race: Race) => race.step(botControls(race.view()));
const raceAll = (track: Track) =>
  COMPUTER_CARS[track.id]!.map((blueprint) => createRace({ blueprint, track }));

/** The unseen computer cars of one track, run a few steps at a time. */
interface Forecast {
  advance(steps: number): void;
  outcomes(player: Outcome): Outcome[];
}

/** By track id, until the page closes: the cars depend on nothing the player does. */
const forecasts = new Map<string, Forecast>();

function outcomeOf(race: Race, player: Outcome): Outcome {
  while (!race.result) {
    const { distance_m, time_s } = race.view();
    if (decided(player, { distance_m, time_s })) {
      return { finished: false, time_s: null, distance_m };
    }
    drive(race);
  }
  return race.result;
}

function forecastOf(track: Track): Forecast {
  let forecast = forecasts.get(track.id);
  if (forecast) return forecast;
  let races: Race[] | null = null;
  const all = () => (races ??= raceAll(track));
  let turn = 0;
  forecast = {
    advance(steps) {
      for (let left = steps; left > 0; left--) {
        const running = all().filter((race) => !race.result);
        if (running.length === 0) break;
        drive(running[turn++ % running.length]!);
      }
    },
    outcomes: (player) => all().map((race) => outcomeOf(race, player)),
  };
  forecasts.set(track.id, forecast);
  return forecast;
}

export function createComputerCars(track: Track): ComputerCars {
  const shown = raceAll(track).map((race, i) => {
    const view = race.view();
    return { race, previous: view, current: view, order: drawOrder(COMPUTER_CARS[track.id]![i]!) };
  });
  const forecast = forecastOf(track);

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
    think: () => forecast.advance(AHEAD_PER_FRAME),
    outcomes: (player) => forecast.outcomes(player),
    cars: (share) =>
      shown.map(({ previous, current, order }) => ({
        view: interpolate(previous, current, share),
        order,
      })),
  };
}
