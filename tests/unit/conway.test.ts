import { describe, expect, test } from "vitest";

import {
  createMultiverse,
  stepMultiverse,
  TILE,
} from "../../src/app/conway-multiverse/lib/multiverse";
import {
  LANDMARKS,
  locate,
  parseRule,
  ruleAt,
  ruleString,
  UNIVERSES,
  GRID,
  type Rule,
} from "../../src/app/conway-multiverse/lib/rules";
import {
  createWorld,
  forecast,
  resizeWorld,
  seedSoup,
  setCell,
  stepWorld,
  type World,
} from "../../src/app/conway-multiverse/lib/world";
import { seedRandom } from "./seeded-random";

const rule = (text: string) => parseRule(text)!;

function worldFrom(rows: string[], text = "B3/S23") {
  const world = createWorld(rows[0].length, rows.length, rule(text));
  [...rows.join("")].forEach((cell, index) => {
    if (cell === "#") setCell(world, index, 1);
  });
  forecast(world);
  return world;
}

const picture = ({ alive, cols, rows }: World) =>
  Array.from({ length: rows }, (_, y) =>
    Array.from(alive.subarray(y * cols, (y + 1) * cols), (cell) =>
      cell ? "#" : ".",
    ).join(""),
  );

/** One generation straight from the definition of a life-like rule. */
function stepByDefinition(cells: number[], size: number, text: string) {
  const [born, survives] = text.slice(1).split("/S");
  return cells.map((alive, index) => {
    let count = 0;
    for (const dy of [-1, 0, 1]) {
      for (const dx of [-1, 0, 1]) {
        if (dx === 0 && dy === 0) continue;
        const x = ((index % size) + dx + size) % size;
        const y = (Math.floor(index / size) + dy + size) % size;
        count += cells[y * size + x];
      }
    }
    return Number((alive ? survives : born).includes(String(count)));
  });
}

describe("rule notation", () => {
  test.each([
    ["B3/S23", "B3/S23"],
    [" b36s23 ", "B36/S23"],
    ["B2/S", "B2/S"],
    ["B/S", "B/S"],
    ["B0123/S87", "B0123/S78"],
  ])("reads %j as %s", (text, expected) => {
    expect(ruleString(rule(text))).toBe(expected);
  });

  test.each(["", "23/3", "B9/S23", "B3/S23x", "S23/B3"])(
    "rejects %j",
    (text) => {
      expect(parseRule(text)).toBeNull();
    },
  );
});

describe("the map", () => {
  test("gives every universe its own rule and finds it again", () => {
    const seen = new Set<Rule>();
    for (let row = 0; row < GRID; row += 1) {
      for (let col = 0; col < GRID; col += 1) {
        seen.add(ruleAt(col, row));
        expect(locate(ruleAt(col, row))).toEqual({ col, row });
      }
    }
    expect(seen.size).toBe(UNIVERSES);
  });

  test("holds every landmark, but no rules with gaps", () => {
    for (const landmark of LANDMARKS) {
      expect(locate(landmark.rule), landmark.name).not.toBeNull();
    }
    expect(locate(rule("B36/S23"))).toBeNull();
  });
});

describe("a universe", () => {
  test("flips a blinker and ages the cell that stays", () => {
    const world = worldFrom([".....", ".....", ".###.", ".....", "....."]);
    stepWorld(world);
    expect(picture(world)).toEqual([
      ".....",
      "..#..",
      "..#..",
      "..#..",
      ".....",
    ]);
    expect(world).toMatchObject({ generation: 1, population: 3 });
    expect([7, 12, 17, 11].map((index) => world.ages[index])).toEqual([
      1, 2, 1, 0,
    ]);
  });

  test("flies a glider around the edges and back", () => {
    const start = [
      ".#......",
      "..#.....",
      "###.....",
      "........",
      "........",
      "........",
      "........",
      "........",
    ];
    const world = worldFrom(start);
    for (let i = 0; i < 4; i += 1) stepWorld(world);
    expect(picture(world).slice(0, 4)).toEqual([
      "........",
      "..#.....",
      "...#....",
      ".###....",
    ]);
    for (let i = 4; i < 32; i += 1) stepWorld(world);
    expect(picture(world)).toEqual(start);
  });

  // B0 rules without S8 are drawn inverted on odd generations.
  test.each([
    ["B3/S23", false],
    ["B36/S125", false],
    ["B0/S8", false],
    ["B0/S", true],
    ["B0123/S01", true],
    ["B03/S23", true],
  ])("follows %s by definition", (text, strobes) => {
    seedRandom(7);
    const size = 12;
    const world = createWorld(size, size, rule(text));
    seedSoup(world, 0.4);
    let expected = [...world.alive];

    for (let generation = 1; generation <= 12; generation += 1) {
      stepWorld(world);
      expected = stepByDefinition(expected, size, text);
      const inverted = strobes && generation % 2 === 1;
      expect([...world.alive]).toEqual(
        inverted ? expected.map((cell) => 1 - cell) : expected,
      );
    }
  });

  test("stays centered and keeps running when resized", () => {
    const world = resizeWorld(
      worldFrom([".....", ".....", ".###.", ".....", "....."]),
      7,
      5,
    );
    expect(picture(world)[2]).toBe("..###..");
    stepWorld(world);
    expect(picture(world)).toEqual([
      ".......",
      "...#...",
      "...#...",
      "...#...",
      ".......",
    ]);
  });
});

test("the bitwise multiverse matches a plain board in every universe", () => {
  seedRandom(11);
  const multiverse = createMultiverse();
  const worlds = multiverse.rules.map((entry, u) => {
    const world = createWorld(TILE, TILE, entry);
    for (let i = 0; i < TILE * TILE; i += 1) {
      const row = multiverse.cells[u * TILE + (i >> 5)];
      if ((row >>> (i & 31)) & 1) setCell(world, i, 1);
    }
    forecast(world);
    return world;
  });

  for (let generation = 0; generation < 10; generation += 1) {
    stepMultiverse(multiverse);
    worlds.forEach(stepWorld);
  }

  const cells = TILE * TILE;
  const mismatched = worlds.filter((world, u) => {
    const ages = multiverse.ages.subarray(u * cells, (u + 1) * cells);
    return (
      multiverse.population[u] !== world.population ||
      ages.some((age, i) => age !== world.ages[i])
    );
  });
  expect(mismatched.map((world) => ruleString(world.rule))).toEqual([]);
  expect(multiverse.living).toBe(
    worlds.filter((world) => world.population > 0).length,
  );
});
