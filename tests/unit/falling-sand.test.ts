import { describe, expect, test, vi } from "vitest";

import { FallingSandEngine, Material } from "../../src/app/falling-sand/engine";
import {
  parseWorld,
  serializeWorld,
} from "../../src/app/falling-sand/lib/serialization";
import { SandWorld } from "../../src/app/falling-sand/lib/world";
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
  TNT,
  NITRO,
  FUSE,
  SEED,
  FLOWER,
} = Material;

const SIZE = 48;
const FLOOR = SIZE - 1;

type Placement = [x: number, y: number, material: Material, life?: number];

/** An engine holding only the given cells. */
function sandbox(placements: Placement[]) {
  const world = new SandWorld(SIZE, SIZE);
  for (const [x, y, material, life] of placements) {
    world.assign(world.index(x, y), material, life);
  }
  const engine = new FallingSandEngine(SIZE, SIZE);
  engine.load(serializeWorld(world));
  return engine;
}

const cellAt = (engine: FallingSandEngine, x: number, y: number) =>
  parseWorld(engine.serialize()).cells[y * SIZE + x] as Material;

const count = (engine: FallingSandEngine, material: Material) =>
  engine.getMaterialCounts()[material];

/** Every chance the rules take comes up, or none of them do. */
const always = () => vi.spyOn(Math, "random").mockReturnValue(0);
const never = () => vi.spyOn(Math, "random").mockReturnValue(0.999);

const WELL_X = 10;

/** A one-cell-wide stone shaft, filled from the floor up. */
const well = (...bottomUp: Material[]): Placement[] => [
  ...Array.from({ length: 20 }, (_, i): Placement[] => [
    [WELL_X - 1, FLOOR - i, STONE],
    [WELL_X + 1, FLOOR - i, STONE],
  ]).flat(),
  ...bottomUp.map((material, i): Placement => [WELL_X, FLOOR - i, material]),
];

const wellContents = (engine: FallingSandEngine, depth: number) =>
  Array.from({ length: depth }, (_, i) => cellAt(engine, WELL_X, FLOOR - i));

describe("movement", () => {
  test("sand falls a cell per step and rests on the floor", () => {
    const engine = sandbox([[5, FLOOR - 2, SAND]]);
    engine.step();
    expect(cellAt(engine, 5, FLOOR - 1)).toBe(SAND);
    engine.step(5);
    expect(cellAt(engine, 5, FLOOR)).toBe(SAND);
    expect(count(engine, SAND)).toBe(1);
  });

  test("materials settle by density", () => {
    seedRandom(1);
    const engine = sandbox(well(OIL, WATER, NITRO, MUD, SAND));
    engine.step(60);
    expect(wellContents(engine, 5)).toEqual([SAND, MUD, NITRO, WATER, OIL]);
  });

  test("inert materials are never created or lost", () => {
    seedRandom(2);
    const mix = [SAND, WATER, OIL, STONE, EMPTY];
    const engine = sandbox(
      Array.from({ length: SIZE * SIZE }, (_, i): Placement => [
        i % SIZE,
        Math.floor(i / SIZE),
        mix[Math.floor(Math.random() * mix.length)],
      ]),
    );
    const before = engine.getMaterialCounts();
    engine.step(200);
    expect(engine.getMaterialCounts()).toEqual(before);
  });

  test("smoke rises, then fades", () => {
    const engine = sandbox([[5, 20, SMOKE, 6]]);
    engine.step(3);
    expect(cellAt(engine, 5, 17)).toBe(SMOKE);
    engine.step(3);
    expect(count(engine, SMOKE)).toBe(0);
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
    const engine = sandbox(well(...from));
    engine.step();
    expect(wellContents(engine, 2)).toEqual(to);
  });

  test("acid eats wood but not its glass jar", () => {
    seedRandom(5);
    const jar: Placement[] = [];
    for (let y = 0; y < 5; y += 1) {
      for (let x = 0; x < 5; x += 1) {
        const isWall = x % 4 === 0 || y % 4 === 0;
        const isCenter = x === 2 && y === 2;
        jar.push([10 + x, 10 + y, isWall ? GLASS : isCenter ? WOOD : ACID]);
      }
    }
    const engine = sandbox(jar);
    engine.step(300);
    expect(count(engine, WOOD)).toBe(0);
    expect(count(engine, GLASS)).toBe(16);
  });

  test("plants only grow when watered", () => {
    always();
    const dry = sandbox(well(STONE, PLANT));
    dry.step(50);
    expect(count(dry, PLANT)).toBe(1);

    const watered = sandbox(well(WATER, PLANT));
    watered.step();
    expect(count(watered, PLANT)).toBe(2);
  });

  test("a seed on dirt grows into a flowering plant", () => {
    seedRandom(6);
    const engine = sandbox([
      [20, FLOOR, DIRT],
      [20, FLOOR - 1, SEED],
    ]);
    engine.step(500);
    expect(count(engine, SEED)).toBe(0);
    expect(count(engine, PLANT)).toBeGreaterThan(5);
    expect(count(engine, FLOWER)).toBeGreaterThan(0);
  });
});

describe("explosions", () => {
  const TNT_RADIUS = 14;

  test("TNT clears its radius, sparing stone, metal, and everything beyond", () => {
    never();
    const engine = sandbox([
      [20, 20, TNT],
      [20, 19, FIRE, 50],
      [20 + TNT_RADIUS, 20, WOOD],
      [20 + TNT_RADIUS + 1, 20, WOOD],
      [15, 20, STONE],
      [16, 20, METAL],
    ]);
    engine.step();
    expect(count(engine, TNT)).toBe(0);
    expect(cellAt(engine, 20 + TNT_RADIUS, 20)).not.toBe(WOOD);
    expect(cellAt(engine, 20 + TNT_RADIUS + 1, 20)).toBe(WOOD);
    expect(cellAt(engine, 15, 20)).toBe(STONE);
    expect(cellAt(engine, 16, 20)).toBe(METAL);
  });

  test("one charge sets off another within reach", () => {
    never();
    const engine = sandbox([
      [10, 20, TNT],
      [10, 19, FIRE, 50],
      [20, 20, TNT],
      [30, 20, WOOD],
    ]);
    engine.step();
    expect(count(engine, TNT)).toBe(0);
    expect(count(engine, WOOD)).toBe(0);
  });

  test("a fuse burns along its length before the charge goes off", () => {
    never();
    const fuse = Array.from({ length: 8 }, (_, i): Placement => [
      11 + i,
      FLOOR,
      FUSE,
    ]);
    const engine = sandbox([[10, FLOOR, LAVA], ...fuse, [19, FLOOR, TNT]]);
    engine.step(3);
    expect(count(engine, TNT)).toBe(1);
    engine.step(20);
    expect(count(engine, TNT)).toBe(0);
  });
});

describe("saved worlds", () => {
  const save = () => {
    const world = new SandWorld(SIZE, SIZE);
    world.assign(0, FIRE, 0xc02a);
    world.assign(SIZE * SIZE - 1, FLOWER);
    return { world, saved: JSON.parse(serializeWorld(world)) };
  };

  test("come back exactly as they were", () => {
    const { world, saved } = save();
    const { width, height, cells, life, shade } = world;
    expect(parseWorld(JSON.stringify(saved))).toEqual({
      width,
      height,
      cells,
      life,
      shade,
    });
  });

  test.each([
    ["another version", { version: 2 }, /not a supported/],
    ["a missing layer", { life: undefined }, /not a supported/],
    ["a tiny world", { width: 4, height: 4 }, /invalid world size/],
    ["an enormous world", { width: 9999, height: 9999 }, /invalid world size/],
    ["truncated cells", { cells: btoa("abc") }, /incomplete/],
    ["truncated life", { life: btoa("abcd") }, /incomplete/],
    ["truncated shades", { shade: btoa("abc") }, /incomplete/],
    [
      "unknown materials",
      { cells: btoa("\xff".repeat(SIZE * SIZE)) },
      /unknown material/,
    ],
  ])("are refused with %s", (_, change, message) => {
    const { saved } = save();
    expect(() => parseWorld(JSON.stringify({ ...saved, ...change }))).toThrow(
      message,
    );
  });
});
