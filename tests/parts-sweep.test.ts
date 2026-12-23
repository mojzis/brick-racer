/** R3: random legal cars from every part, driven at random, rockets included. */
import { expect, it } from 'vitest';
import { PHYSICS } from '../src/data/physics';
import { PARTS, type PartId } from '../src/data/parts';
import { MEADOW } from '../src/data/tracks';
import { coinsFor } from '../src/game/coins';
import { newGarage, placePart } from '../src/game/garage';
import { botControls } from '../src/sim/bot';
import { checkCar } from '../src/sim/check-car';
import { touches, type Blueprint, type PlacedPart } from '../src/sim/geometry';
import { seededRandom } from '../src/sim/random';
import { createRace, type Controls, type RaceView } from '../src/sim/race';
import { add, swap } from './drive';
import { UPGRADED } from './cars';

const CARS = 80;
const IDS = Object.keys(PARTS) as PartId[];
const OFTEN: PartId[] = ['brick-2x1', 'rocket-t1', 'rocket-t2', 'rocket-t3'];

/** Two wheels under bricks, then a seat, a motor, a battery and anything else on top. */
function randomCar(random: () => number): Blueprint {
  const below = (n: number) => Math.floor(random() * n);
  const pick = (ids: readonly PartId[]) => ids[below(ids.length)]!;
  const ofKind = (kind: string) => IDS.filter((id) => PARTS[id].kind === kind);
  let state = newGarage(Object.fromEntries(IDS.map((id) => [id, 12])));
  const left = 1 + below(3);
  for (const x of [left, left + 3 + below(3)]) state = placePart(state, pick(ofKind('wheel')), x, 0);
  for (const x of [left, left + 2, left + 4]) state = placePart(state, 'brick-2x1', x, 1);
  const rest = [pick(ofKind('motor')), pick(ofKind('battery')), 'seat' as const];
  for (let i = below(6); i > 0; i--) rest.push(random() < 0.4 ? pick(OFTEN) : pick(IDS));
  for (const id of rest) {
    for (let attempt = 0; attempt < 200; attempt++) {
      const before = state;
      state = placePart(state, id, below(10), below(attempt < 30 ? 4 : 7));
      if (state !== before) break;
    }
  }
  return state.blueprint;
}

/** Controls that change every so often. */
function randomDriver(random: () => number): () => Controls {
  let held: Controls = { gas: true, brake: false, tilt: 0 };
  let steps = 0;
  return () => {
    if (steps-- <= 0) {
      steps = Math.floor(random() * 90);
      held = {
        gas: random() < 0.85,
        brake: random() < 0.05,
        tilt: random() < 0.6 ? 0 : random() < 0.5 ? 1 : -1,
        rocket: random() < 0.3,
      };
    }
    return held;
  };
}

/** Indices of the attached parts that still reach the seat through touching attached parts. */
function reachable(blueprint: Blueprint, view: RaceView): number[] {
  const on: PlacedPart[] = view.parts
    .filter((p) => p.attached)
    .map((p) => ({ part: PARTS[p.id], index: p.index, ...blueprint.parts[p.index]! }));
  const reached = new Set(on.filter((p) => p.part.kind === 'seat'));
  for (const from of reached) {
    for (const to of on) if (to.part.kind !== 'wheel' && touches(from, to)) reached.add(to);
  }
  const wheels = on.filter((w) => w.part.kind === 'wheel' && [...reached].some((p) => touches(w, p)));
  return [...reached, ...wheels].map((p) => p.index).sort((a, b) => a - b);
}

/** No attached motor, battery or wheel. */
const cannotDrive = (view: RaceView) =>
  ['motor', 'battery', 'wheel'].some(
    (kind) => !view.parts.some((p) => p.attached && PARTS[p.id].kind === kind),
  );

/** With tilt held either way, a car that lost its drive still ends soon. */
function heldTiltEnds(car: Blueprint, note: string): number {
  let most = 0;
  for (const tilt of [1, -1] as const) {
    const race = createRace({ blueprint: car, track: MEADOW });
    let without = 0;
    while (!race.result) {
      race.step({ gas: true, brake: false, tilt, rocket: true });
      if (cannotDrive(race.view())) without++;
    }
    expect(without * PHYSICS.step_s, `tilt ${tilt} ${note}`).toBeLessThanOrEqual(60);
    const coins = coinsFor(race.result);
    expect(coins.flips, `tilt ${tilt} ${note}`).toBeLessThanOrEqual(150);
    most = Math.max(most, coins.total);
  }
  return most;
}

it('special parts sweep: every random car ends normally', { timeout: 120_000 }, () => {
  const random = seededRandom(1);
  let raced = 0;
  let losing = 0;
  let broken = 0;
  let burning = 0;
  let most = 0;
  for (let tries = 0; raced < CARS && tries < 3000; tries++) {
    const car = randomCar(random);
    if (!checkCar(car).ok) continue;
    raced++;
    const note = JSON.stringify(car);
    most = Math.max(most, heldTiltEnds(car, note));
    const race = createRace({ blueprint: car, track: MEADOW });
    const controls = randomDriver(random);
    const order = race.view().parts.map((p) => p.index);
    let attached = order.length;
    let burnt = false;
    let steps = 0;
    while (!race.result) {
      race.step(controls());
      if (++steps % 10 !== 0 && !race.result) continue;
      const view = race.view();
      expect(view.parts.map((p) => p.index)).toEqual(order);
      const values = view.parts.flatMap((p) => [p.x_m, p.y_m, p.angle_rad]);
      values.push(view.distance_m, view.speed_m_s, view.battery, view.rocket?.fuel ?? 0);
      expect(values.every(Number.isFinite), note).toBe(true);
      const now = view.parts.filter((p) => p.attached).map((p) => p.index);
      expect(now.length, note).toBeLessThanOrEqual(attached);
      expect([...now].sort((a, b) => a - b), note).toEqual(reachable(car, view));
      expect(view.parts.find((p) => p.id === 'seat')!.attached, note).toBe(true);
      attached = now.length;
      burnt ||= view.rocket?.burning ?? false;
    }
    const capacity_j = car.parts.reduce((sum, { id }) => {
      const part = PARTS[id];
      return sum + (part.kind === 'battery' ? part.capacity_j : 0);
    }, 0);
    if (race.result.end === 'timeout') {
      expect(capacity_j, note).toBeGreaterThanOrEqual(PHYSICS.runCap_s * PHYSICS.idleDrain_w);
    }
    if (attached < order.length) losing++;
    if (race.result.end === 'broken') broken++;
    if (burnt) burning++;
    const coins = coinsFor(race.result);
    expect(coins.flips, note).toBeLessThanOrEqual(150);
    most = Math.max(most, coins.total);
  }
  // Reported, not asserted: two t3 rockets can pass 500 with the cap.
  console.log(`special parts sweep: largest total of a run ${most} coins`);
  expect(raced).toBeGreaterThanOrEqual(60);
  const reached = `${losing} losing, ${broken} broken, ${burning} burning`;
  expect(losing, reached).toBeGreaterThanOrEqual(20);
  expect(broken, reached).toBeGreaterThanOrEqual(5);
  expect(burning, reached).toBeGreaterThanOrEqual(10);
});

it('rocket payout: quitting a t3 rocket car never pays more than driving on', { timeout: 60_000 }, () => {
  let car = swap(UPGRADED, 'wheel-t1', 'wheel-t3');
  car = swap(swap(car, 'motor-t1', 'motor-t3'), 'battery-small', 'battery-t3');
  car = add(car, ['rocket-t3', 8, 1], ['wing-t3', 1, 1]);
  const controls = (view: RaceView): Controls => ({ ...botControls(view), rocket: true });
  const full = createRace({ blueprint: car, track: MEADOW });
  let steps = 0;
  for (; !full.result; steps++) full.step(controls(full.view()));
  const best = coinsFor(full.result).total;

  let samples = 0;
  for (let at = 0; at < steps; at += 10, samples++) {
    const run = createRace({ blueprint: car, track: MEADOW });
    for (let i = 0; i < at; i++) run.step(controls(run.view()));
    run.quit();
    expect(coinsFor(run.result!).total, `step ${at}`).toBeLessThanOrEqual(best);
  }
  expect(samples).toBeGreaterThanOrEqual(40);
});

/** Cars that farmed flips with gas, tilt and rocket held, as `id x y`. */
const FARMERS: readonly (readonly [1 | -1, string])[] = [
  [
    1,
    'wheel-t3 3 0, brick-2x1 3 1, brick-2x1 5 1, brick-2x1 7 1, motor-small 2 1, battery-t2 7 2, ' +
      'seat 7 3, rocket-t3 6 2, brick-2x1 0 1, motor-t1 5 2',
  ],
  [
    -1,
    'wheel-t3 2 0, brick-2x1 2 1, brick-2x1 4 1, brick-2x1 6 1, motor-t2 7 2, battery-t3 7 0, ' +
      'seat 1 1, rocket-t3 0 2, rocket-t3 0 1, rocket-t2 1 3',
  ],
];

it('flip cap: a car that farms flips is paid for three', () => {
  for (const [tilt, layout] of FARMERS) {
    const car: Blueprint = {
      parts: layout.split(', ').map((part) => {
        const [id, x, y] = part.split(' ');
        return { id: id as PartId, x: Number(x), y: Number(y) };
      }),
    };
    const race = createRace({ blueprint: car, track: MEADOW });
    while (!race.result) race.step({ gas: true, brake: false, tilt, rocket: true });
    expect(race.result.flips, layout).toBeGreaterThan(3);
    expect(coinsFor(race.result).flips, layout).toBe(150);
  }
});
