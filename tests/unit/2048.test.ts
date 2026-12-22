import { describe, expect, test } from "vitest";

import {
  canMove,
  slide,
  spawnTile,
  type Tile,
} from "../../src/app/2048/lib/game";

const toTiles = (rows: number[][]): Tile[] =>
  rows
    .flatMap((values, row) =>
      values.map((value, col) => ({ id: row * 4 + col + 1, value, row, col })),
    )
    .filter((tile) => tile.value > 0);

const toRows = (tiles: Tile[]) => {
  const rows = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  for (const tile of tiles) {
    if (!tile.consumed) rows[tile.row][tile.col] = tile.value;
  }
  return rows;
};

const EMPTY = [0, 0, 0, 0];

describe("slide", () => {
  const board = [
    [2, 0, 2, 4],
    [0, 4, 0, 4],
    [2, 0, 0, 8],
    [2, 4, 2, 0],
  ];

  test.each([
    {
      direction: "left",
      gained: 12,
      expected: [
        [4, 4, 0, 0],
        [8, 0, 0, 0],
        [2, 8, 0, 0],
        [2, 4, 2, 0],
      ],
    },
    {
      direction: "right",
      gained: 12,
      expected: [
        [0, 0, 4, 4],
        [0, 0, 0, 8],
        [0, 0, 2, 8],
        [0, 2, 4, 2],
      ],
    },
    {
      direction: "up",
      gained: 24,
      expected: [
        [4, 8, 4, 8],
        [2, 0, 0, 8],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
    },
    {
      direction: "down",
      gained: 24,
      expected: [
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [2, 0, 0, 8],
        [4, 8, 4, 8],
      ],
    },
  ] as const)(
    "moves and merges $direction",
    ({ direction, gained, expected }) => {
      const result = slide(toTiles(board), direction);
      expect(toRows(result.tiles)).toEqual(expected);
      expect(result).toMatchObject({ moved: true, gained });
    },
  );

  test.each([
    { name: "four equal tiles into two pairs", row: [2, 2, 2, 2], to: [4, 4] },
    { name: "a merged tile only once", row: [4, 2, 2, 0], to: [4, 4] },
    { name: "the pair nearest the edge first", row: [2, 2, 2, 0], to: [4, 2] },
    { name: "nothing through a blocker", row: [2, 4, 0, 2], to: [2, 4, 2] },
  ])("merges $name", ({ row, to }) => {
    const { tiles } = slide(toTiles([row, EMPTY, EMPTY, EMPTY]), "left");
    expect(toRows(tiles)[0].filter(Boolean)).toEqual(to);
  });

  test("reports no move when nothing can shift", () => {
    const rows = [[2, 4, 2, 0], [4, 0, 0, 0], EMPTY, EMPTY];
    const result = slide(toTiles(rows), "left");
    expect(result).toMatchObject({ moved: false, gained: 0 });
    expect(toRows(result.tiles)).toEqual(rows);
  });

  test("keeps merged-away tiles for one move, under their replacement", () => {
    const first = slide(toTiles([[2, 0, 0, 2], EMPTY, EMPTY, EMPTY]), "right");
    expect(first.tiles).toHaveLength(3);
    expect(new Set(first.tiles.map((tile) => tile.id)).size).toBe(3);
    for (const tile of first.tiles) {
      expect(tile).toMatchObject({ row: 0, col: 3 });
    }

    const second = slide(first.tiles, "left");
    expect(second.tiles).toHaveLength(1);
    expect(second.tiles[0]).toMatchObject({ value: 4, row: 0, col: 0 });
  });
});

describe("canMove", () => {
  // The 16 that ends row 0 matches the start of row 1, which isn't a pair.
  const stuck = [
    [2, 4, 8, 16],
    [16, 2, 4, 8],
    [2, 4, 8, 16],
    [16, 2, 4, 8],
  ];

  test("ends the game on a full board with no pairs", () => {
    expect(canMove(toTiles(stuck))).toBe(false);
  });

  test.each([
    { name: "an empty cell", row: 3, col: 3, value: 0 },
    { name: "a horizontal pair", row: 3, col: 3, value: 4 },
    { name: "a vertical pair", row: 3, col: 3, value: 16 },
  ])("plays on with $name in the last corner", ({ row, col, value }) => {
    const rows = stuck.map((values) => [...values]);
    rows[row][col] = value;
    expect(canMove(toTiles(rows))).toBe(true);
  });
});

describe("spawnTile", () => {
  const full = toTiles(Array.from({ length: 4 }, () => [2, 4, 8, 16]));

  test("fills the only free cell with an unused id", () => {
    const tiles = full.filter((tile) => tile.row !== 2 || tile.col !== 1);
    const tile = spawnTile(tiles)!;
    expect(tile).toMatchObject({ row: 2, col: 1 });
    expect([2, 4]).toContain(tile.value);
    expect(tiles.map(({ id }) => id)).not.toContain(tile.id);
  });

  test("has nowhere to go on a full board", () => {
    expect(spawnTile(full)).toBeNull();
  });
});
