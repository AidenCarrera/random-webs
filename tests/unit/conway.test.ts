import { describe, expect, test } from "vitest";

import {
  COLUMNS,
  getCenter,
  GRID,
  locate,
  MAP_SIZE,
  ruleAt,
  tileAt,
  UNIVERSES,
} from "../../src/app/conway-multiverse/lib/atlas";
import {
  blend,
  Camera,
  fitMap,
} from "../../src/app/conway-multiverse/lib/camera";
import { LANDMARKS } from "../../src/app/conway-multiverse/lib/landmarks";
import {
  createSnowflake,
  rotate,
  SEED_SIZE,
  SEEDS,
  STAMPS,
  toSeed,
} from "../../src/app/conway-multiverse/lib/patterns";
import {
  parseRule,
  ruleString,
  type Rule,
} from "../../src/app/conway-multiverse/lib/rules";
import { World } from "../../src/app/conway-multiverse/lib/world";
import { seedRandom } from "./seeded-random";

const rule = (text: string) => parseRule(text)!;

function worldFrom(rows: string[], text = "B3/S23") {
  const world = new World(rows[0].length, rows.length, rule(text));
  const cells = [...rows.join("")].flatMap((cell, index) =>
    cell === "#" ? [index] : [],
  );
  world.paint(cells, 1);
  return world;
}

const picture = ({ alive, columns, rows }: World) =>
  Array.from({ length: rows }, (_, y) =>
    Array.from(alive.subarray(y * columns, (y + 1) * columns), (cell) =>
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
    for (let row = 0; row < GRID; row++) {
      for (let column = 0; column < GRID; column++) {
        const tile = { column, row };
        const { x, y } = getCenter(tile);
        seen.add(ruleAt(tile));
        expect(locate(ruleAt(tile))).toEqual(tile);
        expect(tileAt(x, y)).toEqual(tile);
      }
    }
    expect(seen.size).toBe(UNIVERSES);
    expect(tileAt(COLUMNS.starts[1] - 1, 0)).toBeNull();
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
    world.step();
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
    for (let i = 0; i < 4; i++) world.step();
    expect(picture(world).slice(0, 4)).toEqual([
      "........",
      "..#.....",
      "...#....",
      ".###....",
    ]);
    for (let i = 4; i < 32; i++) world.step();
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
    const world = new World(size, size, rule(text));
    world.scatter();
    let expected = [...world.alive];

    for (let generation = 1; generation <= 12; generation++) {
      world.step();
      expected = stepByDefinition(expected, size, text);
      const inverted = strobes && generation % 2 === 1;
      expect([...world.alive]).toEqual(
        inverted ? expected.map((cell) => 1 - cell) : expected,
      );
    }
  });

  test("stays centered and keeps running when resized", () => {
    const world = worldFrom([
      ".....",
      ".....",
      ".###.",
      ".....",
      ".....",
    ]).resize(7, 5);
    expect(picture(world)[2]).toBe("..###..");
    world.step();
    expect(picture(world)).toEqual([
      ".......",
      "...#...",
      "...#...",
      "...#...",
      ".......",
    ]);
  });

  test("draws lines without holes, and stamps across its edges", () => {
    const world = new World(6, 4, rule("B3/S23"));
    world.paint(world.getLine(0, 23), 1);
    expect(picture(world)).toEqual(["#.....", ".##...", "...##.", ".....#"]);

    world.clear();
    world.paint(world.getStamp({ name: "Row", rows: ["###"] }, 0), 1);
    expect(picture(world)[0]).toBe("##...#");
    // Painting over live cells must not count them twice.
    world.paint([0, 1, 2], 1);
    expect(world.population).toBe(4);
    world.paint([0, 1, 2, 5], 0);
    expect(world.population).toBe(0);
    expect(world.canChange).toBe(false);
  });
});

describe("patterns", () => {
  test("fit the pad, and come back after four turns", () => {
    for (const pattern of SEEDS) {
      const cells = pattern.rows.join("").replaceAll(".", "").length;
      expect(toSeed(pattern).reduce((sum, cell) => sum + cell, 0)).toBe(cells);
    }
    for (const pattern of STAMPS) {
      const width = pattern.rows[0].length;
      expect(pattern.rows.every((row) => row.length === width)).toBe(true);
      expect(rotate(rotate(rotate(rotate(pattern))))).toEqual(pattern);
    }
    expect(rotate({ name: "", rows: ["#.", "##"] }).rows).toEqual(["##", "#."]);
  });

  test("snowflakes look the same from every side", () => {
    seedRandom(4);
    const flake = createSnowflake();
    const at = (x: number, y: number) => flake[y * SEED_SIZE + x];
    for (let y = 0; y < SEED_SIZE; y++) {
      for (let x = 0; x < SEED_SIZE; x++) {
        expect(at(x, y)).toBe(at(SEED_SIZE - 1 - x, y));
        expect(at(x, y)).toBe(at(y, x));
      }
    }
  });
});

describe("the camera", () => {
  const size = { width: 1000, height: 700 };

  test("keeps the spot under the pointer still while zooming", () => {
    const camera = new Camera();
    camera.resize(size);
    const anchor = { x: 200, y: -120 };
    const locateAnchor = () => {
      const { x, y, zoom } = camera.view;
      return [x + anchor.x / zoom, y + anchor.y / zoom];
    };
    const [x, y] = locateAnchor();
    camera.zoomBy(8, anchor);
    for (let i = 0; i < 120; i++) camera.update(1 / 60);
    expect(camera.view.zoom / fitMap(size).zoom).toBeCloseTo(8, 1);
    expect(locateAnchor()[0]).toBeCloseTo(x, 0);
    expect(locateAnchor()[1]).toBeCloseTo(y, 0);
  });

  test("glides between two views and stays on the map", () => {
    const far = fitMap(size);
    const near = { x: 100, y: 1600, zoom: 10 };
    for (const [from, to] of [
      [far, near],
      [near, far],
    ]) {
      for (const [t, expected] of [
        [0, from],
        [1, to],
      ] as const) {
        const view = blend(from, to, t);
        expect(view.x).toBeCloseTo(expected.x);
        expect(view.y).toBeCloseTo(expected.y);
        expect(view.zoom).toBeCloseTo(expected.zoom);
      }
    }

    const camera = new Camera();
    camera.resize(size);
    camera.move({ x: -99999, y: 99999 });
    expect(camera.view).toMatchObject({ x: MAP_SIZE, y: 0 });
  });
});
