import type { ItemKind } from "./items";

/** The garden is a square this wide, with 0, 0 in the middle. */
export const GARDEN_SIZE = 32;
/** The distance between two tines of the rake. */
export const TINE_GAP = 0.17;
/** How far from the middle of a water stroke the shore is, from 0 to 1. */
export const SHORE = 0.7;

export type Point = [x: number, z: number];

export type Item = {
  id: string;
  kind: ItemKind;
  x: number;
  z: number;
  turn: number;
  size: number;
};

/** Something done to the sand. Later marks cover earlier ones. */
export type Mark =
  | { kind: "rake"; points: Point[]; width: number; isWavy: boolean }
  | { kind: "ring"; center: Point; radius: number; width: number }
  | { kind: "water" | "smooth"; points: Point[]; width: number };

export type Garden = { items: Item[]; marks: Mark[] };

export const distance = (a: Point, b: Point) =>
  Math.hypot(a[0] - b[0], a[1] - b[1]);

export function clampToGarden([x, z]: Point): Point {
  const edge = GARDEN_SIZE / 2 - 0.5;
  const clamp = (value: number) => Math.min(Math.max(value, -edge), edge);
  return [clamp(x), clamp(z)];
}

function distanceToSegment([x, z]: Point, a: Point, b: Point) {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const lengthSquared = dx * dx + dz * dz || 1;
  const along = ((x - a[0]) * dx + (z - a[1]) * dz) / lengthSquared;
  const t = Math.min(Math.max(along, 0), 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

/** The latest pour or sweep over a spot decides. */
export function isWater(marks: Mark[], point: Point) {
  const latest = marks.findLast((mark) => {
    if (mark.kind !== "water" && mark.kind !== "smooth") return false;
    const reach = (mark.width / 2) * SHORE;
    return mark.points.some(
      (end, index) =>
        distanceToSegment(point, mark.points[index - 1] ?? end, end) < reach,
    );
  });
  return latest?.kind === "water";
}
