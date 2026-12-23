import { GRID } from '../data/grid';
import type { PartKind } from '../data/parts';
import { findPart, overlaps, type Blueprint, type PlacedPart } from './geometry';
import { looseParts } from './loose-parts';

const REQUIRED = ['seat', 'wheel', 'motor', 'battery'] as const satisfies readonly PartKind[];
const PROBLEMS = ['disconnected', 'overlap', 'out-of-bounds', 'unknown-part'] as const;

export type MissingKind = (typeof REQUIRED)[number];
export type CarProblem = (typeof PROBLEMS)[number];

export type CarCheck =
  | { ok: true }
  | { ok: false; missing: MissingKind[]; problems: CarProblem[] };

export function checkCar(blueprint: Blueprint): CarCheck {
  const found = new Set<CarProblem>();
  const kinds = new Set<PartKind>();
  const placed: PlacedPart[] = [];

  blueprint.parts.forEach(({ id, x, y }, index) => {
    const part = findPart(id);
    if (!part) {
      found.add('unknown-part');
      return;
    }
    kinds.add(part.kind);
    if (!Number.isInteger(x) || !Number.isInteger(y)) {
      found.add('out-of-bounds');
      return;
    }
    if (x < 0 || y < 0 || x + part.w > GRID.width || y + part.h > GRID.height) {
      found.add('out-of-bounds');
    }
    placed.push({ part, index, x, y });
  });

  if (placed.some((a, i) => placed.slice(i + 1).some((b) => overlaps(a, b)))) found.add('overlap');
  if (looseParts(blueprint).length > 0) found.add('disconnected');

  const missing = REQUIRED.filter((kind) => !kinds.has(kind));
  const problems = PROBLEMS.filter((problem) => found.has(problem));
  return missing.length === 0 && problems.length === 0
    ? { ok: true }
    : { ok: false, missing, problems };
}
