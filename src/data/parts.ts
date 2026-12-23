export type PartId =
  | 'brick-2x1'
  | 'seat'
  | 'wheel-small'
  | 'wheel-t1'
  | 'motor-small'
  | 'motor-t1'
  | 'battery-small'
  | 'wheel-t2'
  | 'wheel-t3'
  | 'motor-t2'
  | 'motor-t3'
  | 'battery-t1'
  | 'battery-t2'
  | 'battery-t3'
  | 'spring-t1'
  | 'spring-t2'
  | 'spring-t3'
  | 'wing-t1'
  | 'wing-t2'
  | 'wing-t3'
  | 'bumper-t1'
  | 'bumper-t2'
  | 'bumper-t3'
  | 'rocket-t1'
  | 'rocket-t2'
  | 'rocket-t3';

interface PartBase {
  id: PartId;
  /** 0 = starter. */
  tier: number;
  /** Footprint in grid cells. */
  w: number;
  h: number;
  mass_kg: number;
}

export type Part = PartBase &
  (
    | { kind: 'brick' }
    /** Body in the lower cell, driver's head in the upper one. */
    | { kind: 'seat' }
    /** The radius may be larger than the cell. */
    | { kind: 'wheel'; radius_m: number }
    | { kind: 'motor'; torque_nm: number; topSpeed_rad_s: number; drain_w: number }
    | { kind: 'battery'; capacity_j: number }
    /** Suspension of the wheel that hangs on it; lower is softer and longer. */
    | { kind: 'spring'; frequency_hz: number }
    /** Damps the car's rotation. */
    | { kind: 'wing'; damping_nms: number }
    /** Never knocked off by a hit; the tiers differ in height. */
    | { kind: 'bumper' }
    /** Pushes the way the car points, for `burn_s` of holding. */
    | { kind: 'rocket'; thrust_n: number; burn_s: number }
  );

export type PartKind = Part['kind'];

export const PARTS: Readonly<Record<PartId, Readonly<Part>>> = {
  'brick-2x1': { id: 'brick-2x1', kind: 'brick', tier: 0, w: 2, h: 1, mass_kg: 3 },
  seat: { id: 'seat', kind: 'seat', tier: 0, w: 1, h: 2, mass_kg: 5 },
  'wheel-small': { id: 'wheel-small', kind: 'wheel', tier: 0, w: 1, h: 1, mass_kg: 3, radius_m: 0.25 },
  'wheel-t1': { id: 'wheel-t1', kind: 'wheel', tier: 1, w: 1, h: 1, mass_kg: 3, radius_m: 0.36 },
  'motor-small': {
    id: 'motor-small', kind: 'motor', tier: 0, w: 1, h: 1, mass_kg: 18,
    torque_nm: 60, topSpeed_rad_s: 22, drain_w: 100,
  },
  'motor-t1': {
    id: 'motor-t1', kind: 'motor', tier: 1, w: 1, h: 1, mass_kg: 18,
    torque_nm: 102, topSpeed_rad_s: 30, drain_w: 130,
  },
  'battery-small': {
    id: 'battery-small', kind: 'battery', tier: 0, w: 1, h: 1, mass_kg: 5, capacity_j: 2600,
  },
  'wheel-t2': { id: 'wheel-t2', kind: 'wheel', tier: 2, w: 1, h: 1, mass_kg: 4, radius_m: 0.45 },
  'wheel-t3': { id: 'wheel-t3', kind: 'wheel', tier: 3, w: 1, h: 1, mass_kg: 5, radius_m: 0.55 },
  'motor-t2': {
    id: 'motor-t2', kind: 'motor', tier: 2, w: 1, h: 1, mass_kg: 18,
    torque_nm: 150, topSpeed_rad_s: 36, drain_w: 160,
  },
  'motor-t3': {
    id: 'motor-t3', kind: 'motor', tier: 3, w: 1, h: 1, mass_kg: 18,
    torque_nm: 210, topSpeed_rad_s: 42, drain_w: 200,
  },
  'battery-t1': {
    id: 'battery-t1', kind: 'battery', tier: 1, w: 1, h: 1, mass_kg: 5, capacity_j: 4000,
  },
  'battery-t2': {
    id: 'battery-t2', kind: 'battery', tier: 2, w: 1, h: 1, mass_kg: 5, capacity_j: 6000,
  },
  'battery-t3': {
    id: 'battery-t3', kind: 'battery', tier: 3, w: 1, h: 1, mass_kg: 5, capacity_j: 9000,
  },
  'spring-t1': {
    id: 'spring-t1', kind: 'spring', tier: 1, w: 1, h: 1, mass_kg: 2, frequency_hz: 5,
  },
  'spring-t2': {
    id: 'spring-t2', kind: 'spring', tier: 2, w: 1, h: 1, mass_kg: 2, frequency_hz: 4.3,
  },
  'spring-t3': {
    id: 'spring-t3', kind: 'spring', tier: 3, w: 1, h: 1, mass_kg: 2, frequency_hz: 3.7,
  },
  'wing-t1': {
    id: 'wing-t1', kind: 'wing', tier: 1, w: 1, h: 1, mass_kg: 2, damping_nms: 20,
  },
  'wing-t2': {
    id: 'wing-t2', kind: 'wing', tier: 2, w: 1, h: 1, mass_kg: 2, damping_nms: 40,
  },
  'wing-t3': {
    id: 'wing-t3', kind: 'wing', tier: 3, w: 1, h: 1, mass_kg: 2, damping_nms: 80,
  },
  'bumper-t1': {
    id: 'bumper-t1', kind: 'bumper', tier: 1, w: 1, h: 1, mass_kg: 4,
  },
  'bumper-t2': {
    id: 'bumper-t2', kind: 'bumper', tier: 2, w: 1, h: 2, mass_kg: 5,
  },
  'bumper-t3': {
    id: 'bumper-t3', kind: 'bumper', tier: 3, w: 1, h: 3, mass_kg: 6,
  },
  'rocket-t1': {
    id: 'rocket-t1', kind: 'rocket', tier: 1, w: 1, h: 1, mass_kg: 3, thrust_n: 300, burn_s: 2,
  },
  'rocket-t2': {
    id: 'rocket-t2', kind: 'rocket', tier: 2, w: 1, h: 1, mass_kg: 3, thrust_n: 450, burn_s: 2.5,
  },
  'rocket-t3': {
    id: 'rocket-t3', kind: 'rocket', tier: 3, w: 1, h: 1, mass_kg: 3, thrust_n: 650, burn_s: 3,
  },
};

/** What a new game starts with (R1). */
export const STARTER_INVENTORY: Readonly<Partial<Record<PartId, number>>> = {
  'brick-2x1': 6,
  'wheel-small': 2,
  'motor-small': 1,
  'battery-small': 1,
  seat: 1,
};
