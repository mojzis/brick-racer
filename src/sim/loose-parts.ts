import { findPart, overlaps, touches, type Blueprint, type PlacedPart } from './geometry';

// Overlapping parts count as joined: that is reported as `overlap`, not twice.
const joined = (a: PlacedPart, b: PlacedPart) => touches(a, b) || overlaps(a, b);
const isWheel = (p: PlacedPart) => p.part.kind === 'wheel';

/** Joined non-wheel parts and the wheels on them. */
interface Group {
  body: PlacedPart[];
  members: PlacedPart[];
}

/** A wheel joins the group it touches but never links two parts. */
function groupsOf(placed: readonly PlacedPart[]): Group[] {
  const wheels = placed.filter(isWheel);
  const rest = new Set(placed.filter((p) => !isWheel(p)));
  const groups: Group[] = [];
  for (const first of rest) {
    const reached = new Set([first]);
    // A Set visits entries added while it is being iterated.
    for (const from of reached) {
      for (const to of rest) if (joined(from, to)) reached.add(to);
    }
    for (const p of reached) rest.delete(p);
    const body = [...reached];
    const onBody = wheels.filter((w) => body.some((p) => joined(w, p)));
    groups.push({ body, members: [...body, ...onBody] });
  }
  return groups;
}

const hasSeat = (g: Group) => g.body.some((p) => p.part.kind === 'seat');
const byPosition = (a: PlacedPart, b: PlacedPart) => a.y - b.y || a.x - b.x;
const lowest = (g: Group) => [...g.body].sort(byPosition)[0]!;

/** Most parts; then a seat; then the lowest, leftmost non-wheel part. */
const byRank = (a: Group, b: Group) =>
  b.members.length - a.members.length ||
  Number(hasSeat(b)) - Number(hasSeat(a)) ||
  byPosition(lowest(a), lowest(b));

/**
 * Indices into `blueprint.parts` of the parts not joined to the main group, ascending.
 * Unknown parts and parts off the cell raster are ignored; `checkCar` reports those.
 */
export function looseParts(blueprint: Blueprint): number[] {
  const placed: PlacedPart[] = [];
  blueprint.parts.forEach(({ id, x, y }, index) => {
    const part = findPart(id);
    if (part && Number.isInteger(x) && Number.isInteger(y)) placed.push({ part, index, x, y });
  });
  const main = new Set(groupsOf(placed).sort(byRank)[0]?.members);
  return placed.filter((p) => !main.has(p)).map((p) => p.index);
}
