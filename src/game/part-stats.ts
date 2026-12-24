/** What the shop shows of a part: each stat as a share of the best there is, all from `PARTS`. */
import { PARTS, type Part, type PartId, type PartKind } from '../data/parts';
import type { Wallet } from './shop';

export type Stat =
  | 'speed' | 'power' | 'drain' | 'battery' | 'softness' | 'steadiness' | 'height' | 'burn' | 'weight';

export interface StatShare {
  stat: Stat;
  /** Above 0, at most 1. */
  share: number;
}

type Of<K extends PartKind> = Extract<Part, { kind: K }>;

const ALL = Object.values(PARTS);
const ofKind = <K extends PartKind>(kind: K) => ALL.filter((p): p is Of<K> => p.kind === kind);

/** One value of a part over the largest of its kind. */
function ofLargest<K extends PartKind>(part: Of<K>, value: (part: Of<K>) => number): number {
  return value(part) / Math.max(...ofKind(part.kind as K).map(value));
}

/** Kinds whose tiers differ in weight, and the brick, which has nothing else to show. */
const WEIGHED: readonly PartKind[] = ['brick', 'wheel', 'bumper'];
const HEAVIEST_KG = Math.max(...ALL.filter((p) => WEIGHED.includes(p.kind)).map((p) => p.mass_kg));

/** No grip: every wheel has the same friction (docs/decisions/0018). */
export function statsOf(id: PartId): StatShare[] {
  const part = PARTS[id];
  const weight: StatShare = { stat: 'weight', share: part.mass_kg / HEAVIEST_KG };
  switch (part.kind) {
    case 'seat':
      return [];
    case 'brick':
      return [weight];
    case 'wheel':
      return [{ stat: 'speed', share: ofLargest<'wheel'>(part, (p) => p.radius_m) }, weight];
    case 'motor':
      return [
        { stat: 'speed', share: ofLargest<'motor'>(part, (p) => p.topSpeed_rad_s) },
        { stat: 'power', share: ofLargest<'motor'>(part, (p) => p.torque_nm) },
        { stat: 'drain', share: ofLargest<'motor'>(part, (p) => p.drain_w) },
      ];
    case 'battery':
      return [{ stat: 'battery', share: ofLargest<'battery'>(part, (p) => p.capacity_j) }];
    case 'spring':
      // How far it sags under a load goes with 1 / frequency².
      return [{ stat: 'softness', share: ofLargest<'spring'>(part, (p) => p.frequency_hz ** -2) }];
    case 'wing':
      return [{ stat: 'steadiness', share: ofLargest<'wing'>(part, (p) => p.damping_nms) }];
    case 'bumper':
      return [{ stat: 'height', share: ofLargest<'bumper'>(part, (p) => p.h) }, weight];
    case 'rocket':
      return [
        { stat: 'power', share: ofLargest<'rocket'>(part, (p) => p.thrust_n) },
        { stat: 'burn', share: ofLargest<'rocket'>(part, (p) => p.burn_s) },
      ];
  }
}

/** The highest tier of a kind the player has, on the car or not; null without any. */
export function bestOwned(kind: PartKind, owned: Wallet['owned']): PartId | null {
  const have = ofKind(kind).filter(({ id }) => (owned[id] ?? 0) > 0);
  return have.sort((a, b) => b.tier - a.tier)[0]?.id ?? null;
}
