/** The cars the computer drives (R11): three builds per track, slow to fast. */
import type { Blueprint } from '../sim/geometry';
import type { PartId } from './parts';

type Placed = readonly [PartId, x: number, y: number];
type Tier = 'small' | 't1' | 't2' | 't3';

/** The wheels, motor and battery of a build. */
interface Drive {
  wheel: Tier;
  motor: Tier;
  battery: Tier;
}

const bricks = (...at: [number, number][]): Placed[] => at.map(([x, y]) => ['brick-2x1', x, y]);

function build(drive: Drive, frame: Placed[], wheels: number[], motor: number, battery: number) {
  return (seat: number): Blueprint => ({
    parts: [
      ...frame,
      ...wheels.map((x): Placed => [`wheel-${drive.wheel}` as PartId, x, 0]),
      [`motor-${drive.motor}` as PartId, motor, 2] as const,
      [`battery-${drive.battery}` as PartId, battery, 2] as const,
      ['seat', seat, 2] as const,
    ].map(([id, x, y]) => ({ id, x, y })),
  });
}

const long = (drive: Drive) =>
  build(drive, bricks([1, 1], [3, 1], [5, 1], [7, 1], [5, 2]), [1, 8], 2, 7)(4);
const six = (drive: Drive) =>
  build(drive, bricks([1, 1], [3, 1], [5, 1], [7, 1]), [1, 5, 8], 3, 6)(5);
const wing = (drive: Drive) => {
  const extras: Placed[] = [['wing-t1', 2, 2], ['bumper-t1', 8, 1]];
  return build(drive, [...bricks([2, 1], [4, 1], [6, 1]), ...extras], [2, 7], 3, 7)(5);
};
/** A `six` with a wing in its free cell. */
const winged = (car: Blueprint, id: PartId): Blueprint => ({ parts: [...car.parts, { id, x: 4, y: 2 }] });

const of = (wheel: Tier, motor: Tier, battery: Tier): Drive => ({ wheel, motor, battery });

/** By track id. */
export const COMPUTER_CARS: Readonly<Record<string, readonly Blueprint[]>> = {
  meadow: [
    long(of('small', 'small', 't1')),
    six(of('t1', 'small', 't1')),
    wing(of('t2', 't1', 't1')),
  ],
  hills: [
    long(of('t1', 'small', 't1')),
    six(of('t2', 'small', 't1')),
    wing(of('t2', 't1', 't1')),
  ],
  junkyard: [
    long(of('t1', 'small', 't2')),
    six(of('t2', 'small', 't2')),
    wing(of('t2', 't1', 't1')),
  ],
  canyon: [
    long(of('t2', 't1', 't2')),
    six(of('t2', 't2', 't2')),
    wing(of('t3', 't2', 't2')),
  ],
  cliffs: [
    six(of('t1', 't2', 't3')),
    six(of('t2', 't2', 't2')),
    six(of('t3', 't3', 't3')),
  ],
  moon: [
    winged(six(of('t1', 'small', 't3')), 'wing-t1'),
    wing(of('t2', 'small', 't3')),
    winged(six(of('t3', 't1', 't3')), 'wing-t2'),
  ],
  beach: [
    winged(six(of('t2', 'small', 't3')), 'wing-t1'),
    winged(six(of('t1', 't1', 't3')), 'wing-t1'),
    winged(six(of('t2', 't1', 't3')), 'wing-t2'),
  ],
  volcano: [
    winged(six(of('t1', 't2', 't3')), 'wing-t1'),
    wing(of('t2', 't2', 't3')),
    winged(six(of('t3', 't2', 't3')), 'wing-t2'),
  ],
  islands: [
    winged(six(of('t2', 'small', 't3')), 'wing-t1'),
    winged(six(of('t1', 't1', 't3')), 'wing-t1'),
    winged(six(of('t2', 't1', 't3')), 'wing-t2'),
  ],
};
