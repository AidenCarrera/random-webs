// The map holds every rule whose birth counts and survival counts each form one
// unbroken range, or none at all. That makes 46 options per half, so 46 × 46 =
// 2,116 universes. Rows are birth ranges and columns are survival ranges,
// grouped into families by where the range starts. Inside a family, ranges grow
// upward and to the right, so B3/S2 sits in the bottom left of its family.

import { NEIGHBOR_COUNTS, type Rule } from "./rules";

/** Universes along each side of the map. */
export const GRID = 46;
export const UNIVERSES = GRID * GRID;

/** Cells along each side of a universe. The gaps are measured in cells too. */
export const TILE = 32;
const GAP = 4;
const FAMILY_GAP = 16;

export type Tile = { column: number; row: number };

/** Its ranges all start at the same count. */
type Family = { label: string; start: number; end: number };

function createAxis(letter: string, growsForward: boolean) {
  const masks: number[] = [];
  /** Where each universe begins, in cells. */
  const starts: number[] = [];
  const families: Family[] = [];
  let edge = 0;

  for (let first = 0; first <= 9; first++) {
    // The last family is just the empty range.
    const ranges = NEIGHBOR_COUNTS.slice(first).map((last) =>
      NEIGHBOR_COUNTS.slice(first, last + 1).reduce(
        (mask, count) => mask | (1 << count),
        0,
      ),
    );
    if (first === 9) ranges.push(0);
    if (!growsForward) ranges.reverse();

    const start = edge;
    for (const mask of ranges) {
      masks.push(mask);
      starts.push(edge);
      edge += TILE + GAP;
    }
    const label = first === 9 ? `${letter}∅` : `${letter}${first}+`;
    families.push({ label, start, end: edge - GAP });
    edge += FAMILY_GAP - GAP;
  }
  return { masks, starts, families };
}

export const COLUMNS = createAxis("S", true);
export const ROWS = createAxis("B", false);

/** Cells along each side of the whole map. */
export const MAP_SIZE = COLUMNS.starts[GRID - 1] + TILE;

export const ruleAt = ({ column, row }: Tile): Rule =>
  ROWS.masks[row] | (COLUMNS.masks[column] << 9);

/** Where a rule is on the map, or null when one of its ranges has a gap. */
export function locate(rule: Rule): Tile | null {
  const column = COLUMNS.masks.indexOf(rule >>> 9);
  const row = ROWS.masks.indexOf(rule & 0x1ff);
  return column < 0 || row < 0 ? null : { column, row };
}

/** The universe at a spot on the map, or null between them. */
export function tileAt(x: number, y: number): Tile | null {
  const find = (starts: number[], spot: number) =>
    starts.findIndex((start) => spot >= start && spot < start + TILE);
  const column = find(COLUMNS.starts, x);
  const row = find(ROWS.starts, y);
  return column < 0 || row < 0 ? null : { column, row };
}

export const getCenter = ({ column, row }: Tile) => ({
  x: COLUMNS.starts[column] + TILE / 2,
  y: ROWS.starts[row] + TILE / 2,
});
