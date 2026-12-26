import { describe, expect, test, vi } from "vitest";

import {
  DISCOVERY_IDS,
  type DiscoveryId,
} from "../../src/app/falling-sand/lib/discoveries";
import { Material, MATERIALS } from "../../src/app/falling-sand/lib/materials";
import { parse, serialize } from "../../src/app/falling-sand/lib/saves";
import { drawScene, SCENES } from "../../src/app/falling-sand/lib/scenes";
import { SHELF_ITEMS } from "../../src/app/falling-sand/lib/shelf";
import { step } from "../../src/app/falling-sand/lib/step";
import {
  blow,
  paint,
  placeTap,
  strike,
} from "../../src/app/falling-sand/lib/tools";
import { World } from "../../src/app/falling-sand/lib/world";
import { seedRandom } from "./seeded-random";

const {
  EMPTY,
  SAND,
  WATER,
  FIRE,
  LAVA,
  PLANT,
  ACID,
  STONE,
  WOOD,
  OIL,
  SALT,
  ICE,
  SMOKE,
  STEAM,
  DIRT,
  MUD,
  COAL,
  METAL,
  GLASS,
  METHANE,
  TNT,
  NITRO,
  FUSE,
  SEED,
  FLOWER,
  TAP,
  FISH,
  ANT,
} = Material;

const SIZE = 48;
const FLOOR = SIZE - 1;

type Placement = [x: number, y: number, material: Material, life?: number];

/** A world holding only the given cells, and what gets discovered in it. */
function createWorld(placements: Placement[]) {
  const world = new World(SIZE, SIZE);
  const found = new Set<DiscoveryId>();
  world.onDiscover = (id) => found.add(id);
  for (const [x, y, material, life] of placements) {
    world.set(y * SIZE + x, material, life);
  }
  return { world, found };
}

const run = (world: World, steps: number) => {
  for (let i = 0; i < steps; i++) step(world);
};

const countAll = (world: World) => {
  const counts = MATERIALS.map(() => 0);
  for (const material of world.cells) counts[material]++;
  return counts;
};

const count = (world: World, material: Material) => countAll(world)[material];

/** Every chance the rules take comes up, or none of them do. */
const always = () => vi.spyOn(Math, "random").mockReturnValue(0);
const never = () => vi.spyOn(Math, "random").mockReturnValue(0.999);

const box = (
  [left, top]: [number, number],
  [right, bottom]: [number, number],
  material: Material,
) => {
  const cells: Placement[] = [];
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) cells.push([x, y, material]);
  }
  return cells;
};

const WELL_X = 10;

/** A one-cell-wide stone shaft, filled from the floor up. */
const well = (...bottomUp: Material[]): Placement[] => [
  ...box([WELL_X - 1, FLOOR - 19], [WELL_X - 1, FLOOR], STONE),
  ...box([WELL_X + 1, FLOOR - 19], [WELL_X + 1, FLOOR], STONE),
  ...bottomUp.map((material, i): Placement => [WELL_X, FLOOR - i, material]),
];

const wellContents = (world: World, depth: number) =>
  Array.from({ length: depth }, (_, i) => world.at(WELL_X, FLOOR - i));

describe("movement", () => {
  test("sand falls a cell per step and rests on the floor", () => {
    const { world } = createWorld([[5, FLOOR - 2, SAND]]);
    step(world);
    expect(world.at(5, FLOOR - 1)).toBe(SAND);
    run(world, 5);
    expect(world.at(5, FLOOR)).toBe(SAND);
    expect(count(world, SAND)).toBe(1);
  });

  test("materials settle by density", () => {
    seedRandom(1);
    const { world } = createWorld(well(OIL, WATER, NITRO, MUD, SAND));
    run(world, 60);
    expect(wellContents(world, 5)).toEqual([SAND, MUD, NITRO, WATER, OIL]);
  });

  test("materials that don't react are never created or lost", () => {
    seedRandom(2);
    const mix = [SAND, WATER, OIL, STONE, EMPTY];
    const { world } = createWorld(
      Array.from({ length: SIZE * SIZE }, (_, i): Placement => [
        i % SIZE,
        Math.floor(i / SIZE),
        mix[Math.floor(Math.random() * mix.length)],
      ]),
    );
    const before = countAll(world);
    run(world, 200);
    expect(countAll(world)).toEqual(before);
  });

  test("smoke rises, then fades", () => {
    const { world } = createWorld([[5, 20, SMOKE, 6]]);
    run(world, 3);
    expect(world.at(5, 17)).toBe(SMOKE);
    run(world, 3);
    expect(count(world, SMOKE)).toBe(0);
  });
});

describe("reactions", () => {
  test.each([
    { name: "lava on water", from: [WATER, LAVA], to: [STEAM, STONE] },
    { name: "lava on ice", from: [ICE, LAVA], to: [STEAM, STONE] },
    { name: "fire on ice", from: [ICE, FIRE], to: [STEAM, SMOKE] },
    { name: "lava on sand", from: [SAND, LAVA], to: [GLASS, LAVA] },
    { name: "coal on lava", from: [LAVA, COAL], to: [LAVA, FIRE] },
    { name: "mud on lava", from: [LAVA, MUD], to: [LAVA, DIRT] },
    { name: "salt on water", from: [WATER, SALT], to: [WATER, EMPTY] },
    { name: "dirt on water", from: [WATER, DIRT], to: [EMPTY, MUD] },
    { name: "ice on water", from: [WATER, ICE], to: [ICE, ICE] },
  ])("$name", ({ from, to }) => {
    always();
    const { world } = createWorld(well(...from));
    step(world);
    expect(wellContents(world, 2)).toEqual(to);
  });

  test("acid eats wood but not its glass jar", () => {
    seedRandom(5);
    const { world } = createWorld([
      ...box([10, 10], [14, 14], GLASS),
      ...box([11, 11], [13, 13], ACID),
      [12, 12, WOOD],
    ]);
    run(world, 300);
    expect(count(world, WOOD)).toBe(0);
    expect(count(world, GLASS)).toBe(16);
  });

  test("plants only grow when watered", () => {
    seedRandom(3);
    const { world: dry } = createWorld(well(STONE, PLANT));
    run(dry, 1500);
    expect(count(dry, PLANT)).toBe(1);

    const { world: wet } = createWorld(well(WATER, PLANT));
    run(wet, 1500);
    expect(count(wet, PLANT)).toBeGreaterThan(1);
  });

  test("a seed on dirt grows into a flowering plant", () => {
    seedRandom(6);
    const { world, found } = createWorld([
      [20, FLOOR, DIRT],
      [20, FLOOR - 1, SEED],
    ]);
    run(world, 500);
    expect(count(world, SEED)).toBe(0);
    expect(count(world, PLANT)).toBeGreaterThan(5);
    expect(count(world, FLOWER)).toBeGreaterThan(0);
    expect(found).toContain("bloom");
  });

  test("metal carries heat to fuel at its other end", () => {
    seedRandom(7);
    const { world, found } = createWorld([
      ...box([10, FLOOR], [20, FLOOR], METAL),
      [9, FLOOR, STONE],
      [10, FLOOR - 1, LAVA],
      [9, FLOOR - 1, STONE],
      [11, FLOOR - 1, STONE],
      [21, FLOOR, WOOD],
      [20, FLOOR - 1, COAL],
    ]);
    run(world, 400);
    expect(count(world, COAL)).toBe(0);
    expect(found).toContain("conduction");
  });

  test("metal cools down again once the heat is gone", () => {
    const { world } = createWorld(box([5, FLOOR], [40, FLOOR], METAL));
    for (let x = 5; x <= 40; x++) world.life[FLOOR * SIZE + x] = 160;
    run(world, 100);
    expect(world.life[FLOOR * SIZE + 20]).toBeGreaterThan(0);
    run(world, 100);
    expect(Math.max(...world.life)).toBe(0);
  });

  test("seeds sink all the way through deep water", () => {
    seedRandom(4);
    const pool = box([5, 2], [9, FLOOR], WATER);
    const { world } = createWorld([
      ...box([4, 0], [4, FLOOR], STONE),
      ...box([10, 0], [10, FLOOR], STONE),
      ...pool,
      [7, 2, SEED],
    ]);
    run(world, 300);
    const seed = world.cells.indexOf(SEED);
    expect(Math.floor(seed / SIZE)).toBe(FLOOR);
  });
});

describe("explosions", () => {
  const RADIUS = MATERIALS[TNT].blast!;

  test("TNT clears its radius, sparing stone, metal, and all beyond", () => {
    never();
    const { world } = createWorld([
      [20, 20, TNT],
      [20, 19, FIRE, 50],
      [20 + RADIUS, 20, WOOD],
      [20 + RADIUS + 1, 20, WOOD],
      [15, 20, STONE],
      [16, 20, METAL],
    ]);
    step(world);
    expect(count(world, TNT)).toBe(0);
    expect(world.at(20 + RADIUS, 20)).not.toBe(WOOD);
    expect(world.at(20 + RADIUS + 1, 20)).toBe(WOOD);
    expect(world.at(15, 20)).toBe(STONE);
    expect(world.at(16, 20)).toBe(METAL);
  });

  test("one charge sets off another within reach", () => {
    never();
    const { world } = createWorld([
      [10, 20, TNT],
      [10, 19, FIRE, 50],
      [20, 20, TNT],
      [30, 20, WOOD],
    ]);
    step(world);
    expect(count(world, TNT)).toBe(0);
    expect(count(world, WOOD)).toBe(0);
  });

  test("the Demolition scene goes up as a chain", () => {
    seedRandom(17);
    const { found } = createWorld([]);
    const world = new World(300, 180);
    world.onDiscover = (id) => found.add(id);
    drawScene(
      world,
      SCENES.find(({ name }) => name === "Demolition")!,
    );
    const fuse = world.cells.indexOf(FUSE);
    world.set(fuse - world.width, FIRE, 60);
    run(world, 1200);
    expect(count(world, TNT)).toBe(0);
    expect(found).toContain("chain");
  });

  test("a fuse burns along its length before the charge goes off", () => {
    never();
    const { world } = createWorld([
      [10, FLOOR, LAVA],
      ...box([11, FLOOR], [18, FLOOR], FUSE),
      [19, FLOOR, TNT],
    ]);
    run(world, 3);
    expect(count(world, TNT)).toBe(1);
    run(world, 20);
    expect(count(world, TNT)).toBe(0);
  });
});

describe("creatures", () => {
  const tank = [
    ...box([10, 20], [30, 40], GLASS),
    ...box([11, 21], [29, 39], WATER),
  ];

  test("fish stay in the water, and multiply when they eat", () => {
    seedRandom(8);
    const { world, found } = createWorld([
      ...tank,
      ...box([15, 30], [25, 30], PLANT),
      [20, 25, FISH],
      [18, 33, FISH],
    ]);
    run(world, 3000);
    expect(count(world, FISH)).toBeGreaterThan(2);
    expect(found).toContain("spawn");
    world.cells.forEach((material, index) => {
      if (material !== FISH) return;
      expect(index % SIZE).toBeGreaterThan(10);
      expect(index % SIZE).toBeLessThan(30);
    });
  });

  test("fish don't last long on land", () => {
    seedRandom(9);
    const { world } = createWorld([[20, FLOOR, FISH]]);
    run(world, 200);
    expect(count(world, FISH)).toBe(1);
    run(world, 60);
    expect(count(world, FISH)).toBe(0);
  });

  test("ants dig tunnels and climb out over the surface", () => {
    seedRandom(10);
    const { world, found } = createWorld([
      ...box([0, 30], [FLOOR, FLOOR], DIRT),
      ...box([10, 29], [20, 29], ANT),
    ]);
    const before = count(world, DIRT);
    run(world, 2000);
    expect(count(world, ANT)).toBe(11);
    expect(count(world, DIRT)).toBeLessThan(before - 10);
    expect(found).toContain("tunnel");
  });
});

describe("tools", () => {
  test("a tap keeps pouring, with gases going up", () => {
    seedRandom(11);
    const { world } = createWorld([]);
    placeTap(world, { x: 12, y: 10 }, SAND);
    placeTap(world, { x: 34, y: 30 }, METHANE);
    run(world, 200);
    expect(count(world, SAND)).toBeGreaterThan(30);
    expect(count(world, METHANE)).toBeGreaterThan(30);
    expect(count(world, TAP)).toBe(10);
  });

  test("wind moves loose things only, and loses none of them", () => {
    seedRandom(12);
    const { world } = createWorld([
      ...box([10, 10], [14, 14], SAND),
      ...box([10, 16], [14, 17], STONE),
    ]);
    const before = countAll(world);
    blow(world, { x: 6, y: 13 }, { x: 12, y: 13 }, 8);
    expect(countAll(world)).toEqual(before);
    expect(world.at(10, 12)).toBe(EMPTY);
    for (let x = 10; x <= 14; x++) expect(world.at(x, 16)).toBe(STONE);
  });

  test("lightning melts sand and heats a whole piece of metal", () => {
    seedRandom(13);
    const { world, found } = createWorld([
      ...box([0, 40], [15, FLOOR], SAND),
      ...box([25, 40], [45, 40], METAL),
    ]);
    strike(world, 6);
    expect(count(world, GLASS)).toBeGreaterThan(5);
    expect(found).toContain("fulgurite");
    strike(world, 27);
    expect(world.life[40 * SIZE + 45]).toBeGreaterThan(0);
    strike(createWorld([]).world, 0);
  });

  test("fire and creatures don't replace what is there", () => {
    seedRandom(14);
    const { world } = createWorld(box([0, 0], [FLOOR, FLOOR], STONE));
    const spot = { x: 20, y: 20 };
    for (const material of [FIRE, FISH, ANT]) {
      paint(world, spot, spot, 10, material);
    }
    expect(count(world, STONE)).toBe(SIZE * SIZE);
  });
});

describe("worlds", () => {
  test("flip upside down, and back again", () => {
    seedRandom(15);
    const { world } = createWorld([]);
    drawScene(world, SCENES[0]);
    const before = serialize(world);
    world.flip();
    expect(serialize(world)).not.toBe(before);
    world.flip();
    expect(serialize(world)).toBe(before);
  });

  test("keep their floor and middle when the window changes", () => {
    const { world } = createWorld([[24, FLOOR, STONE]]);
    world.resize(100, 80);
    expect(world.at(50, 79)).toBe(STONE);
    world.resize(SIZE, SIZE);
    expect(world.at(24, FLOOR)).toBe(STONE);
  });

  test("lose nothing when a phone is turned and turned back", () => {
    seedRandom(16);
    const world = new World(97, 170);
    drawScene(world, SCENES[1]);
    const before = serialize(world);
    world.resize(211, 60);
    expect(serialize(world)).not.toBe(before);
    world.resize(97, 170);
    expect(serialize(world)).toBe(before);
  });

  test.each(SCENES)("$name draws something at any size", (scene) => {
    for (const [width, height] of [
      [90, 140],
      [360, 190],
    ]) {
      const world = new World(width, height);
      drawScene(world, scene);
      run(world, 30);
      expect(count(world, EMPTY)).toBeLessThan(width * height * 0.95);
    }
  });

  test("come back from a save exactly as they were", () => {
    const { world } = createWorld([
      [0, 0, FIRE, 0xc02a],
      [FLOOR, FLOOR, FLOWER],
    ]);
    const { width, height, cells, life, shade } = world;
    expect(parse(serialize(world))).toEqual({
      width,
      height,
      cells,
      life,
      shade,
    });
  });

  test.each([
    ["another version", { version: 2 }, /can be opened/],
    ["a size that isn't a number", { width: "48" }, /can be opened/],
    ["an enormous world", { width: 9999, height: 9999 }, /can be opened/],
    ["truncated cells", { cells: btoa("abc") }, /missing/],
    ["truncated life", { life: btoa("abcd") }, /missing/],
    ["unknown materials", { cells: btoa("\xff".repeat(SIZE ** 2)) }, /unknown/],
  ])("are refused with %s", (_, change, message) => {
    const saved = JSON.parse(serialize(createWorld([]).world));
    expect(() => parse(JSON.stringify({ ...saved, ...change }))).toThrow(
      message,
    );
  });
});

test("every shelf item has its own shortcut", () => {
  const shortcuts = SHELF_ITEMS.map(({ shortcut }) => shortcut);
  expect(new Set(shortcuts).size).toBe(shortcuts.length);
  // P is for taps.
  expect(shortcuts).not.toContain("P");
  expect(DISCOVERY_IDS).toHaveLength(14);
});
