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
/** Out of a race, per slice, every `SLICE_EVERY_MS`: a quarter of a slow device's time. */
const AHEAD_PER_SLICE = 64;
const SLICE_EVERY_MS = 16;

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
const raceAll = (track: Track) =>
  COMPUTER_CARS[track.id]!.map((blueprint) => createRace({ blueprint, track }));

/** The ends of one track's computer cars, worked out a few steps at a time. */
interface Forecast {
  advance(steps: number): void;
  readonly results: SimResult[] | null;
}

/** By track id, until the page closes: the ends depend on nothing the player does. */
const forecasts = new Map<string, Forecast>();

function forecastOf(track: Track): Forecast {
  let forecast = forecasts.get(track.id);
  if (forecast) return forecast;
  let races: Race[] | null = null;
  let results: SimResult[] | null = null;
  forecast = {
    advance(steps) {
      if (results) return;
      races ??= raceAll(track);
      for (let left = steps; left > 0; left--) {
        const running = races.find((race) => !race.result);
        if (!running) break;
        drive(running);
      }
      if (races.every((race) => race.result)) {
        results = races.map((race) => race.result!);
        races = null;
      }
    },
    get results() {
      return results;
    },
  };
  forecasts.set(track.id, forecast);
  return forecast;
}

let timer: number | undefined;

export function stopPreparing(): void {
  window.clearTimeout(timer);
}

/** Works ahead while nobody races, so that even a run quit at once has its place soon. */
export function prepare(tracks: readonly Track[]): void {
  stopPreparing();
  const next = tracks.map(forecastOf).find((forecast) => !forecast.results);
  if (!next) return;
  timer = window.setTimeout(() => {
    next.advance(AHEAD_PER_SLICE);
    prepare(tracks);
  }, SLICE_EVERY_MS);
}

export function createComputerCars(track: Track): ComputerCars {
  const shown = raceAll(track).map((race) => {
    const view = race.view();
    return { race, previous: view, current: view };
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
    results() {
      forecast.advance(Infinity);
      return forecast.results!;
    },
    views: (share) => shown.map((car) => interpolate(car.previous, car.current, share)),
  };
}
