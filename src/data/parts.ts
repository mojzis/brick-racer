export type PartId =
  | 'brick-2x1'
  | 'seat'
  | 'wheel-small'
  | 'wheel-t1'
  | 'motor-small'
  | 'motor-t1'
  | 'battery-small';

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
};

/** What a new game starts with (R1). */
export const STARTER_INVENTORY: Readonly<Partial<Record<PartId, number>>> = {
  'brick-2x1': 6,
  'wheel-small': 2,
  'motor-small': 1,
  'battery-small': 1,
  seat: 1,
};
