import { describe, expect, test } from "vitest";

import {
  DROPS,
  dropTile,
  getTop,
  isStuck,
  play,
  type Direction,
  type Tile,
} from "../../src/app/2048/lib/game";
import { think } from "../../src/app/2048/lib/think";

const toTiles = (rows: number[][]): Tile[] =>
  rows
    .flatMap((values, row) =>
      values.map((value, col) => ({ id: row * 4 + col + 1, value, row, col })),
    )
    .filter((tile) => tile.value > 0);

const toRows = (tiles: Tile[]) => {
  const rows = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  for (const tile of tiles) rows[tile.row][tile.col] = tile.value;
  return rows;
};

const EMPTY = [0, 0, 0, 0];

const STUCK = [
  [2, 4, 8, 16],
  [16, 2, 4, 8],
  [2, 4, 8, 16],
  [16, 2, 4, 8],
];

const playRows = (rows: number[][], direction: Direction) =>
  play(toTiles(rows), direction)!;

describe("sliding", () => {
  const board = [
    [2, 0, 2, 0],
    [0, 16, 0, 0],
    [0, 0, 0, 64],
    [8, 0, 0, 8],
  ];

  test.each([
    {
      direction: "left",
      expected: [
        [4, 0, 0, 0],
        [16, 0, 0, 0],
        [64, 0, 0, 0],
        [16, 0, 0, 0],
      ],
    },
    {
      direction: "right",
      expected: [
        [0, 0, 0, 4],
        [0, 0, 0, 16],
        [0, 0, 0, 64],
        [0, 0, 0, 16],
      ],
    },
    {
      direction: "up",
      expected: [[2, 16, 2, 64], [8, 0, 0, 8], EMPTY, EMPTY],
    },
    {
      direction: "down",
      expected: [EMPTY, EMPTY, [2, 0, 0, 64], [8, 16, 2, 8]],
    },
  ] as const)("moves and merges $direction", ({ direction, expected }) => {
    expect(toRows(playRows(board, direction).tiles)).toEqual(expected);
  });

  test("merges the pair nearest the edge first", () => {
    const { tiles } = playRows([[2, 2, 2, 0], EMPTY, EMPTY, EMPTY], "left");
    expect(toRows(tiles)[0]).toEqual([4, 2, 0, 0]);
  });

  test("merges each tile only once", () => {
    const { tiles } = playRows([[2, 2, 4, 0], EMPTY, EMPTY, EMPTY], "left");
    expect(toRows(tiles)[0]).toEqual([4, 4, 0, 0]);
  });

  test("merges nothing through a blocker", () => {
    const { tiles } = playRows([[2, 4, 0, 2], EMPTY, EMPTY, EMPTY], "left");
    expect(toRows(tiles)[0]).toEqual([2, 4, 2, 0]);
  });

  test("is no move when nothing can shift", () => {
    const rows = [[2, 4, 2, 0], [4, 0, 0, 0], EMPTY, EMPTY];
    expect(play(toTiles(rows), "left")).toBeNull();
  });

  test("slides pairs onto the same cell before they merge", () => {
    const { slid, merges } = playRows(
      [[2, 0, 0, 2], EMPTY, EMPTY, EMPTY],
      "right",
    );
    expect(slid).toHaveLength(2);
    for (const tile of slid) expect(tile).toMatchObject({ row: 0, col: 3 });
    expect(merges).toMatchObject([{ id: 4, gone: 1, value: 4 }]);
  });
});

describe("isStuck", () => {
  test("is over on a full board with no pairs", () => {
    expect(isStuck(toTiles(STUCK))).toBe(true);
  });

  test("isn't over before the first tile", () => {
    expect(isStuck([])).toBe(false);
  });

  test.each([
    { name: "an empty cell", value: 0 },
    { name: "a horizontal pair", value: 4 },
    { name: "a vertical pair", value: 16 },
  ])("plays on with $name in the last corner", ({ value }) => {
    const rows = STUCK.map((values) => [...values]);
    rows[3][3] = value;
    expect(isStuck(toTiles(rows))).toBe(false);
  });
});

describe("dropTile", () => {
  const tiles = toTiles([[2, 4, 0, 0], EMPTY, EMPTY, EMPTY]);

  test("puts down a tile with an unused id", () => {
    const tile = dropTile(tiles, 8, { row: 0, col: 2 })!;
    expect(tile).toMatchObject({ value: 8, row: 0, col: 2 });
    expect(tiles.map(({ id }) => id)).not.toContain(tile.id);
  });

  test("leaves taken cells alone", () => {
    expect(dropTile(tiles, 8, { row: 0, col: 1 })).toBeNull();
  });
});

describe("the computer", () => {
  test("gives up only when it's stuck", () => {
    expect(think(toTiles(STUCK))).toBeNull();
  });

  test("finds the only way out", () => {
    const rows = STUCK.map((values) => [...values]);
    rows[3][3] = 16;
    expect(["up", "down"]).toContain(think(toTiles(rows)));
  });

  test("gets far when nobody gets in its way", () => {
    // A fixed sequence, so this plays out the same every time.
    let seed = 7;
    const pick = (count: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % count;
    };
    const tops = Array.from({ length: 5 }, () => {
      let tiles: Tile[] = [];
      while (getTop(tiles) < 2048) {
        const cell = { row: pick(4), col: pick(4) };
        const tile = dropTile(tiles, DROPS[pick(DROPS.length)], cell);
        if (!tile) continue;
        tiles = [...tiles, tile];
        const direction = think(tiles);
        if (!direction) break;
        tiles = play(tiles, direction)!.tiles;
      }
      return getTop(tiles);
    });
    expect(tops.toSorted((a, b) => a - b)[2]).toBeGreaterThanOrEqual(256);
  });
});
