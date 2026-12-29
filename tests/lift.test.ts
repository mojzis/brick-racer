/** Rockets that point up: turned in the garage, with a control and fuel of their own. */
import { describe, expect, it } from 'vitest';
import { ISLANDS } from '../src/data/bird-tracks';
import { STARTER_INVENTORY } from '../src/data/parts';
import { movePart, newGarage, placePart, turnPart } from '../src/game/garage';
import { newSave, readSave } from '../src/game/save';
import { botControls } from '../src/sim/bot';
import type { Blueprint } from '../src/sim/geometry';
import type { Controls, RaceView } from '../src/sim/race';
import { REF } from './cars';
import { add, drive, IDLE, start, track } from './drive';

const flat = track([[900, 0]], 800);
const LIFT: Controls = { ...IDLE, lift: true };
const ROCKET: Controls = { ...IDLE, rocket: true };

/** The last part points up. */
const up = ({ parts }: Blueprint): Blueprint => ({
  parts: parts.map((p, i) => (i === parts.length - 1 ? { ...p, up: true } : p)),
});
const lifted = (tier: 1 | 2 | 3) => up(add(REF, [`rocket-t${tier}`, 8, 1]));
/** One forward at the back, one up at the front. */
const both = up(add(REF, ['rocket-t1', 1, 1], ['rocket-t2', 8, 1]));
const seat = (view: RaceView) => view.parts.find((p) => p.id === 'seat')!;

describe('lift in the sim', () => {
  it('lift: every tier takes the starter car off the ground, each higher', () => {
    const highest = ([1, 2, 3] as const).map((tier) => {
      const race = start(lifted(tier), flat);
      const from = seat(race.view()).y_m;
      let most = 0;
      for (let i = 0; i < 300 && !race.result; i++) {
        race.step(LIFT);
        most = Math.max(most, seat(race.view()).y_m - from);
      }
      return most;
    });
    expect(highest[0]).toBeGreaterThan(1);
    expect(highest[1]).toBeGreaterThan(highest[0]!);
    expect(highest[2]).toBeGreaterThan(highest[1]!);
  });

  it('lift: each control burns only its own rockets, with a gauge each', () => {
    const fired = (controls: Controls) => {
      const view = drive(start(both, flat), controls, 1);
      return { rocket: view.rocket!.fuel, lift: view.lift!.fuel, on: view.parts.filter((p) => p.burning).map((p) => p.id) };
    };
    const [half, more] = [expect.closeTo(0.5, 5), expect.closeTo(0.6, 5)];
    expect(fired(ROCKET)).toEqual({ rocket: half, lift: 1, on: ['rocket-t1'] });
    expect(fired(LIFT)).toEqual({ rocket: 1, lift: more, on: ['rocket-t2'] });
    const together = fired({ ...ROCKET, lift: true });
    expect(together).toMatchObject({ rocket: half, lift: more });
    expect(together.on.sort()).toEqual(['rocket-t1', 'rocket-t2']);
  });

  it('lift: the forward one pushes on, the other one up', () => {
    const [ahead, above] = [ROCKET, LIFT].map((controls) => drive(start(both, flat), controls, 1));
    expect(ahead!.distance_m).toBeGreaterThan(1);
    expect(above!.distance_m).toBeLessThan(0.5);
    expect(seat(above!).y_m).toBeGreaterThan(seat(ahead!).y_m + 0.5);
  });

  it('lift: null on a car without one, and the views say which rocket points up', () => {
    const plain = start(add(REF, ['rocket-t1', 8, 1]), flat).view();
    expect(plain).toMatchObject({ rocket: { fuel: 1 }, lift: null });
    expect(plain.parts.some((p) => p.up)).toBe(false);
    const view = start(lifted(1), flat).view();
    expect(view).toMatchObject({ rocket: null, lift: { fuel: 1 } });
    expect(view.parts.filter((p) => p.up).map((p) => p.id)).toEqual(['rocket-t1']);
  });

  it('lift: it takes the starter car over the first gap of the islands, which it falls into without', () => {
    const over = (lift: boolean) => {
      const race = start(lifted(2), ISLANDS);
      while (!race.result && race.view().distance_m < 60) {
        const { distance_m } = race.view();
        race.step({ ...botControls(race.view()), lift: lift && distance_m > 30 && distance_m < 42 });
      }
      return race.view().distance_m;
    };
    expect(over(false)).toBeLessThan(50);
    expect(over(true)).toBeGreaterThanOrEqual(60);
  });
});

describe('lift in the garage and the save', () => {
  const owned = { ...STARTER_INVENTORY, 'rocket-t1': 2 };
  const state = placePart(placePart(newGarage(owned), 'brick-2x1', 4, 1), 'rocket-t1', 4, 2);

  it('lift: a turn points a rocket up, the next one forward again', () => {
    const turned = turnPart(state, 1);
    expect(turned.blueprint.parts[1]).toEqual({ id: 'rocket-t1', x: 4, y: 2, up: true });
    expect(turnPart(turned, 1)).toEqual(state);
  });

  it('lift: nothing else turns, and a moved rocket keeps its way', () => {
    expect(turnPart(state, 0)).toBe(state);
    expect(turnPart(state, 7)).toBe(state);
    const moved = movePart(turnPart(state, 1), 1, 5, 2);
    expect(moved.blueprint.parts[1]).toEqual({ id: 'rocket-t1', x: 5, y: 2, up: true });
  });

  it('lift: the save keeps it, on rockets only and only when true', () => {
    const read = (parts: unknown[]) =>
      readSave(JSON.stringify({ ...newSave(), owned, blueprint: { parts } })).blueprint.parts;
    const { parts } = turnPart(state, 1).blueprint;
    expect(read([...parts])).toEqual(parts);
    expect(read([{ id: 'brick-2x1', x: 4, y: 1, up: true }, { id: 'rocket-t1', x: 4, y: 2, up: 'yes' }])).toEqual([
      { id: 'brick-2x1', x: 4, y: 1 },
      { id: 'rocket-t1', x: 4, y: 2 },
    ]);
  });
});
