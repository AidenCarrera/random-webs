export const BOARD_SIZE = 4;
export const WIN_VALUE = 2048;
/** What you can drop. */
export const DROPS = [2, 4, 8];

export const DIRECTIONS = ["up", "down", "left", "right"] as const;
export type Direction = (typeof DIRECTIONS)[number];

export type Cell = { row: number; col: number };
export type Tile = Cell & { id: number; value: number };

/** Two tiles becoming one. `id` lives on in this cell, `gone` doesn't. */
export type Merge = Tile & { gone: number };

export type Move = {
  /** Where every tile slides to, with pairs on top of each other. */
  slid: Tile[];
  merges: Merge[];
  /** The board once all of that is over. */
  tiles: Tile[];
};

const toCell = ({ row, col }: Cell) => row * BOARD_SIZE + col;

export const isSameCell = (a: Cell, b: Cell) => toCell(a) === toCell(b);

export const getTop = (tiles: Tile[]) =>
  Math.max(0, ...tiles.map(({ value }) => value));

/** Puts a new tile down, or returns null if that cell is taken. */
export function dropTile(
  tiles: Tile[],
  value: number,
  { row, col }: Cell,
): Tile | null {
  if (tiles.some((tile) => isSameCell(tile, { row, col }))) return null;
  const id = Math.max(0, ...tiles.map((tile) => tile.id)) + 1;
  return { id, value, row, col };
}

/** Slides everything one way, or returns null if nothing can. */
export function play(tiles: Tile[], direction: Direction): Move | null {
  const isVertical = direction === "up" || direction === "down";
  const isReversed = direction === "right" || direction === "down";
  const slid: Tile[] = [];
  const merges: Merge[] = [];
  let hasMoved = false;

  for (let line = 0; line < BOARD_SIZE; line++) {
    const inLine = tiles
      .filter(({ row, col }) => (isVertical ? col : row) === line)
      .sort((a, b) => toCell(a) - toCell(b));
    if (isReversed) inLine.reverse();

    let slot = 0;
    // The last tile, unless it's already part of a pair.
    let last: Tile | null = null;
    for (const tile of inLine) {
      if (last?.value === tile.value) {
        const { id, row, col } = last;
        slid.push({ ...tile, row, col });
        merges.push({ id, gone: tile.id, value: tile.value * 2, row, col });
        last = null;
        continue;
      }
      const place = isReversed ? BOARD_SIZE - 1 - slot : slot;
      last = {
        ...tile,
        row: isVertical ? place : line,
        col: isVertical ? line : place,
      };
      slid.push(last);
      hasMoved ||= toCell(last) !== toCell(tile);
      slot++;
    }
  }
  if (!hasMoved && merges.length === 0) return null;

  const gone = new Set(merges.map((merge) => merge.gone));
  const grown = new Map(merges.map(({ id, value }) => [id, value]));
  return {
    slid,
    merges,
    tiles: slid
      .filter(({ id }) => !gone.has(id))
      .map((tile) => ({ ...tile, value: grown.get(tile.id) ?? tile.value })),
  };
}

export const isStuck = (tiles: Tile[]) =>
  tiles.length === BOARD_SIZE ** 2 &&
  DIRECTIONS.every((direction) => !play(tiles, direction));
