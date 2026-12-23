/** R11: the computer cars are legal, finish their track, and beat the starter car. */
import { describe, expect, it } from 'vitest';
import { COMPUTER_CARS } from '../src/data/computer-cars';
import { MEADOW, TRACKS } from '../src/data/tracks';
import { placeOf } from '../src/game/place';
import { runBot } from '../src/sim/bot';
import { checkCar } from '../src/sim/check-car';
import { REF, UPGRADED } from './cars';
import { swap } from './drive';

const rivals = (id: string) => COMPUTER_CARS[id]!;

describe('computer builds', () => {
  it('computer builds: three legal cars for every track', () => {
    expect(Object.keys(COMPUTER_CARS)).toEqual(TRACKS.map((t) => t.id));
    for (const { id } of TRACKS) {
      expect(rivals(id)).toHaveLength(3);
      for (const car of rivals(id)) expect(checkCar(car), id).toEqual({ ok: true });
    }
  });

  it('computer builds: each finishes its track on six seeds', { timeout: 60_000 }, () => {
    for (const track of TRACKS) {
      for (const seed of [1, 2, 3, 4, 5, 6]) {
        const on = { ...track, bumps: { ...track.bumps, seed } };
        for (const car of rivals(track.id)) {
          expect(runBot(car, on).finished, `${track.id} seed ${seed}`).toBe(true);
        }
      }
    }
  });

  it('computer builds: slow, middle and fast are at least 3 s apart', () => {
    for (const track of TRACKS) {
      const [slow, middle, fast] = rivals(track.id).map((car) => runBot(car, track).time_s!);
      expect(slow! - middle!, track.id).toBeGreaterThanOrEqual(3);
      expect(middle! - fast!, track.id).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('C7', () => {
  const ends = () => rivals('meadow').map((car) => runBot(car, MEADOW));

  it('C7 the starter car is 4th, far behind each computer car', () => {
    const player = runBot(REF, MEADOW);
    const others = ends();
    expect(placeOf(player, others)).toBe(4);
    for (const rival of others) {
      expect(rival.distance_m - player.distance_m).toBeGreaterThanOrEqual(30);
    }
  });

  it('C7 a tier-2 car is 1st', () => {
    let car = swap(UPGRADED, 'wheel-t1', 'wheel-t2');
    car = swap(swap(car, 'motor-t1', 'motor-t2'), 'battery-small', 'battery-t1');
    expect(placeOf(runBot(car, MEADOW), ends())).toBe(1);
  });
});
