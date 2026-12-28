import { PARTS, type Part, type PartId } from '../data/parts';

export interface BlueprintPart {
  id: PartId;
  /** Bottom-left cell of the part, y up. */
  x: number;
  y: number;
  /** Only on a rocket: it points up instead of forward. */
  up?: true;
}

export interface Blueprint {
  parts: readonly BlueprintPart[];
}

/** A known part on integer cells. `index` is its place in the blueprint. */
export interface PlacedPart {
  part: Readonly<Part>;
  index: number;
  x: number;
  y: number;
  up?: true;
}

export function findPart(id: string): Readonly<Part> | undefined {
  return Object.hasOwn(PARTS, id) ? PARTS[id as PartId] : undefined;
}

/** Lengths of the shared x and y ranges in cells; negative when apart. */
function spans(a: PlacedPart, b: PlacedPart): [number, number] {
  return [
    Math.min(a.x + a.part.w, b.x + b.part.w) - Math.max(a.x, b.x),
    Math.min(a.y + a.part.h, b.y + b.part.h) - Math.max(a.y, b.y),
  ];
}

export function overlaps(a: PlacedPart, b: PlacedPart): boolean {
  const [dx, dy] = spans(a, b);
  return dx > 0 && dy > 0;
}

/** Sharing a cell edge; corners don't count. */
export function touches(a: PlacedPart, b: PlacedPart): boolean {
  const [dx, dy] = spans(a, b);
  return (dx === 0 && dy > 0) || (dy === 0 && dx > 0);
}

/** Middle of the edge two touching parts share, in cells. */
export function sharedEdgeMiddle(a: PlacedPart, b: PlacedPart): { x: number; y: number } {
  return {
    x: (Math.max(a.x, b.x) + Math.min(a.x + a.part.w, b.x + b.part.w)) / 2,
    y: (Math.max(a.y, b.y) + Math.min(a.y + a.part.h, b.y + b.part.h)) / 2,
  };
}
