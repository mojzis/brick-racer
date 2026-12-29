/** R15: a scripted kid climbs the ladder, once with main's coin rates and once with the game's (bot driver). */
import { describe, expect, it } from 'vitest';
import type { PartId } from '../src/data/parts';
import { TRACKS } from '../src/data/tracks';
import { coinsFor } from '../src/game/coins';
import { newGarage } from '../src/game/garage';
import { applyResult, isFinished, isOpen, newProgress } from '../src/game/progress';
import { canBuy, purchase } from '../src/game/shop';
import { runBot } from '../src/sim/bot';
import type { Blueprint } from '../src/sim/geometry';
import type { SimResult } from '../src/sim/race';
import { rideTrack } from '../src/sim/ride';
import { CLIFFS_REF, MOON_REF, REF, UPGRADED } from './cars';
import { swap, upgradedWith } from './drive';

const TIMEOUT = { timeout: 60_000 };
const RIDES = [1, 2] as const;
/** Runs without a new part or a finish after which the kid is stuck. */
const PATIENCE = 100;

/** Only the rear wheel is new. */
const rearWheel = (car: Blueprint, id: PartId): Blueprint => ({
  parts: car.parts.map((part) => (part.x === 2 && part.y === 0 ? { ...part, id } : part)),
});

const T1_T1_T2 = upgradedWith('wheel-t1', 'motor-t1', 'battery-t2');

/** What the kid buys, in this order, and the car it builds with it. */
const LADDER: readonly (readonly [PartId | null, Blueprint])[] = [
  [null, REF],
  ['motor-t1', swap(REF, 'motor-small', 'motor-t1')],
  ['wheel-t1', rearWheel(swap(REF, 'motor-small', 'motor-t1'), 'wheel-t1')],
  ['wheel-t1', UPGRADED],
  ['battery-t1', upgradedWith('wheel-t1', 'motor-t1', 'battery-t1')],
  ['battery-t2', T1_T1_T2],
  ['wheel-t2', rearWheel(T1_T1_T2, 'wheel-t2')],
  ['wheel-t2', upgradedWith('wheel-t2', 'motor-t1', 'battery-t2')],
  ['wheel-t2', swap(CLIFFS_REF, 'motor-t2', 'motor-t1')],
  ['motor-t2', CLIFFS_REF],
  ['battery-t3', swap(CLIFFS_REF, 'battery-t2', 'battery-t3')],
  ['wing-t2', MOON_REF],
];
const UPGRADE = 3;
/** With all parts the kid goes back to its strong motor where the last car is stuck. */
const VOLCANO_CAR = CLIFFS_REF;

const runs = new Map<string, SimResult>();
/** The run of a ladder car on a track; each is simulated once. */
function runOf(rung: number, track: number, ride: number): SimResult {
  const key = `${rung} ${track} ${ride}`;
  const known = runs.get(key);
  if (known) return known;
  const on = TRACKS[track]!;
  const car = on.id === 'volcano' && rung === LADDER.length - 1 ? VOLCANO_CAR : LADDER[rung]![1];
  const result = runBot(car, rideTrack(on, ride));
  runs.set(key, result);
  return result;
}

/** What main (adcae40) pays for a run without computer cars, as literals. */
const mainCoins = (run: SimResult): number =>
  Math.floor(run.distance_m / 10) * 10 +
  Math.floor(run.airtime_s + 1e-9) * 10 +
  Math.min(run.flips, 3) * 50 +
  (run.finished ? 100 : 0);

/** The runs it takes to the tier-1 upgrade and to the finish of each track, from a new game. */
function play(firstRide: number, payOf?: (run: SimResult) => number): number[] {
  let progress = newProgress();
  let { owned } = newGarage();
  let rung = 0;
  let upgrade = 0;
  const finishes: number[] = [];
  let lastStep = 0;
  for (let run = 1; finishes.length < TRACKS.length; run++) {
    if (run - lastStep > PATIENCE) {
      throw new Error(`stuck after part ${rung}, ${finishes.length} tracks finished, run ${run}`);
    }
    const track = TRACKS.findLastIndex(({ id }) => isOpen(progress.best_m, id));
    const { id } = TRACKS[track]!;
    const result = runOf(rung, track, RIDES[(firstRide + run) % RIDES.length]!);
    const before = progress.coins;
    ({ progress } = applyResult(progress, id, result));
    if (payOf) progress = { ...progress, coins: before + payOf(result) };
    if (isFinished(progress.best_m, id)) {
      finishes.push(run);
      lastStep = run;
    }
    for (;;) {
      const next = LADDER[rung + 1]?.[0];
      if (!next || !canBuy({ coins: progress.coins, owned }, next)) break;
      const wallet = purchase({ coins: progress.coins, owned }, next);
      progress = { ...progress, coins: wallet.coins };
      owned = wallet.owned;
      rung++;
      lastStep = run;
      if (rung === UPGRADE) upgrade = run;
    }
  }
  return [upgrade, ...finishes];
}

const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

describe('R15 pace', () => {
  it('R15 the kid owns the parts of every car it builds', () => {
    const owned: Partial<Record<PartId, number>> = { ...newGarage().owned };
    for (const [at, [bought, car]] of LADDER.entries()) {
      if (bought) owned[bought] = (owned[bought] ?? 0) + 1;
      for (const { id } of car.parts) {
        const used = car.parts.filter((part) => part.id === id).length;
        expect(used, `${id} after part ${at}`).toBeLessThanOrEqual(owned[id] ?? 0);
      }
    }
  });

  it('C14 R15 each step of the ladder takes 1.5 to 2.5 times the runs it took on main', TIMEOUT, () => {
    const main = RIDES.map((ride) => play(ride, mainCoins));
    const now = RIDES.map((ride) => play(ride));
    const steps = ['tier-1 upgrade', ...TRACKS.map(({ id }) => `${id} finished`)].map((step, i) => {
      const [before, after] = [mean(main.map((kid) => kid[i]!)), mean(now.map((kid) => kid[i]!))];
      return { step, before, after, ratio: after / before };
    });
    const list = steps.map(({ step, before, after }) => `${step} ${before} -> ${after}`).join(', ');
    console.log(`C14 runs, main -> now: ${list}`);
    expect(steps).toHaveLength(10);
    for (const { step, ratio } of steps) {
      expect(ratio, `${step}: ${list}`).toBeGreaterThanOrEqual(1.5);
      expect(ratio, `${step}: ${list}`).toBeLessThanOrEqual(2.5);
    }
  });

  // The newest open track after each part, as the kid above meets it, without computer cars.
  it.each([
    [3, 'hills'],
    [4, 'junkyard'],
    [5, 'canyon'],
    [6, 'canyon'],
    [7, 'cliffs'],
    [8, 'cliffs'],
    [9, 'moon'],
    [10, 'moon'],
    [11, 'moon'],
  ])('R15 after part %i the newest track, %s, pays more than any replay', TIMEOUT, (rung, id) => {
    const newest = TRACKS.findIndex((track) => track.id === id);
    const pay = (track: number, finishedBefore: boolean) =>
      mean(RIDES.map((ride) => coinsFor(runOf(rung, track, ride), null, finishedBefore).total));
    const replays = TRACKS.slice(0, newest).map((_, track) => pay(track, true));
    console.log(`R15 after part ${rung}: replays ${replays.join(', ')}, ${id} ${pay(newest, false)}`);
    expect(pay(newest, false)).toBeGreaterThan(Math.max(...replays));
  });
});
