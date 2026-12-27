import { describe, expect, it } from "vitest";

import {
  isWater,
  type Garden,
  type Item,
  type Mark,
  type Point,
} from "../../src/app/zen-garden/lib/garden";
import {
  carry,
  dig,
  plant,
  rake,
  spread,
  turn,
} from "../../src/app/zen-garden/lib/gestures";
import {
  ITEMS,
  SHELVES,
  type ItemKind,
} from "../../src/app/zen-garden/lib/items";
import { DEFAULT_LOOK, getLight } from "../../src/app/zen-garden/lib/look";
import { getModel } from "../../src/app/zen-garden/lib/models";
import { getPipe, getPose } from "../../src/app/zen-garden/lib/poses";
import { PRESETS, STARTER } from "../../src/app/zen-garden/lib/presets";
import {
  formatGarden,
  gardenStore,
  parseGarden,
} from "../../src/app/zen-garden/lib/store";

const EMPTY: Garden = { items: [], marks: [] };
const RAKE = { width: 0.85, isWavy: false, item: null, foot: 0 };

let nextId = 0;
const createItem = (kind: ItemKind, [x, z]: Point): Item => ({
  id: `item-${(nextId += 1)}`,
  kind,
  x,
  z,
  turn: 0,
  size: 1,
});

const placed = (kind: ItemKind, point: Point = [0, 0]) =>
  plant(EMPTY, point, (spot) => createItem(kind, spot)).end();

describe("planting", () => {
  it("lets a tree follow the pointer", () => {
    const gesture = plant(EMPTY, [0, 0], (spot) => createItem("maple", spot));
    gesture.move([2, 1], null);

    const { items } = gesture.end();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ x: 2, z: 1 });
  });

  it("scatters moss along the way", () => {
    const gesture = plant(EMPTY, [0, 0], (spot) => createItem("moss", spot));
    for (let x = 0; x <= 3; x += 0.1) gesture.move([x, 0], null);

    expect(gesture.end().items.length).toBeGreaterThan(3);
  });

  it("gives a koi its own puddle, but only on dry sand", () => {
    const pond = placed("koi");
    expect(isWater(pond.marks, [0, 0])).toBe(true);

    const second = plant(pond, [0.2, 0], (spot) => createItem("koi", spot));
    expect(second.end().marks).toBe(pond.marks);
  });

  it("carries things without jumping to the pointer", () => {
    const garden = placed("boulder", [1, 1]);
    const gesture = carry(garden, garden.items[0], [1.3, 1]);
    expect(gesture.end()).toBe(garden);

    gesture.move([3.3, 2], null);
    expect(gesture.end().items[0]).toMatchObject({ x: 3, z: 2 });
  });
});

describe("turning", () => {
  it("turns with sideways drags, and leaves everything else alone", () => {
    const [first, ...others] = STARTER.items;
    const gesture = turn(STARTER, first);
    expect(gesture.end()).toBe(STARTER);

    gesture.move([0, 0], null, 50);
    gesture.move([0, 0], null, 50);
    const { items } = gesture.end();
    expect(items[0].turn).toBeCloseTo(first.turn + 1.2);
    expect(items[0]).toMatchObject({ x: first.x, z: first.z });
    expect(items.slice(1)).toEqual(others);
  });

  it("doesn't set off a bamboo fountain", () => {
    const fountain = createItem("fountain", [0, 0]);
    expect(getPipe({ ...fountain, turn: 3 }, 9)).toEqual(getPipe(fountain, 9));
  });

  it("swings a swimming koi around its spot", () => {
    const koi = createItem("koi", [2, 1]);
    const before = getPose(koi, 9, 1);
    const after = getPose({ ...koi, turn: Math.PI / 2 }, 9, 1);
    expect(after.x - 2).toBeCloseTo(before.z - 1);
    expect(after.z - 1).toBeCloseTo(2 - before.x);
    expect(after.turn).toBeCloseTo(before.turn + Math.PI / 2);
  });
});

describe("raking", () => {
  it("draws a line when dragged", () => {
    const gesture = rake(EMPTY, [0, 0], RAKE);
    for (let x = 0; x <= 2; x += 0.1) gesture.move([x, 0], null);

    expect(gesture.end().marks).toMatchObject([{ kind: "rake" }]);
  });

  it("adds a wider ring with every tap on a stone", () => {
    const garden = placed("boulder");
    const options = { ...RAKE, item: garden.items[0], foot: 0.8 };
    const once = rake(garden, [0.3, 0], options).end();
    const twice = rake(once, [0.3, 0], options).end();

    const [first, second] = twice.marks as Extract<Mark, { kind: "ring" }>[];
    expect(first.center).toEqual([0, 0]);
    expect(first.radius).toBeGreaterThan(0.8);
    expect(second.radius).toBeCloseTo(first.radius + first.width);
  });
});

it("starts over with rings that were swept away", () => {
  const tap = (garden: Garden) => rake(garden, [0, 0], RAKE).end();
  const rings = tap(tap(tap(EMPTY)));
  const swept = spread(rings, [0, 0], "smooth", 5).end();

  const [first] = rings.marks;
  expect(tap(swept).marks.at(-1)).toEqual(first);
});

describe("the shovel", () => {
  it("digs up what it touches", () => {
    const garden = STARTER;
    const gesture = dig(garden, garden.items[0]);
    gesture.move([0, 0], garden.items[1]);

    expect(gesture.end().items).toEqual(garden.items.slice(2));
  });

  it("fills in water, and takes the fish with it", () => {
    const pond = placed("koi");
    const swept = spread(pond, [0, 0], "smooth", 4).end();

    expect(isWater(swept.marks, [0, 0])).toBe(false);
    expect(swept.items).toEqual([]);
  });
});

describe("saved gardens", () => {
  const marks: Mark[] = [
    {
      kind: "rake",
      points: [
        [-2, 0],
        [2, 1],
      ],
      width: 0.85,
      isWavy: true,
    },
    { kind: "ring", center: [1, 1], radius: 0.5, width: 0.51 },
    { kind: "water", points: [[3, 3]], width: 2 },
  ];
  const saved = { garden: { ...STARTER, marks }, look: DEFAULT_LOOK };

  it("come back the same", () => {
    const text = formatGarden(saved);
    expect(formatGarden(parseGarden(text))).toBe(text);
  });

  it.each([
    "",
    "null",
    "{}",
    JSON.stringify({ ...saved, look: { ...saved.look, sand: "lava" } }),
    JSON.stringify({ ...saved, look: { ...saved.look, hour: 5 } }),
    JSON.stringify({
      ...saved,
      garden: {
        items: [saved.garden.items[0], saved.garden.items[0]],
        marks: [],
      },
    }),
    JSON.stringify({
      ...saved,
      garden: {
        items: [],
        marks: [{ kind: "water", points: [[1e8, 0]], width: 1 }],
      },
    }),
    JSON.stringify({
      ...saved,
      garden: { items: [{ ...saved.garden.items[0], kind: "🌱" }], marks: [] },
    }),
    JSON.stringify({
      ...saved,
      garden: { items: [], marks: [{ kind: "rake", points: [], width: 1 }] },
    }),
  ])("reject anything else: %s", (text) => {
    expect(() => parseGarden(text)).toThrow();
  });
});

describe("presets", () => {
  it.each(PRESETS)("$name is unraked, and can be saved", (preset) => {
    const { items, marks } = preset.garden;
    expect(() => parseGarden(formatGarden(preset))).not.toThrow();
    expect(marks.every(({ kind }) => kind === "water")).toBe(true);
    for (const { kind, x, z } of items) {
      if (ITEMS[kind].floats) expect(isWater(marks, [x, z]), kind).toBe(true);
    }
  });

  it("can be undone along with their light, and reset", () => {
    const [preset] = PRESETS;
    const isShown = ({ garden, look }: typeof preset) => {
      expect(gardenStore.get()).toMatchObject({ garden, look });
    };
    const start = { ...preset, garden: STARTER, look: DEFAULT_LOOK };

    gardenStore.open(preset);
    isShown(preset);
    gardenStore.undo();
    isShown(start);
    gardenStore.redo();
    isShown(preset);

    gardenStore.reset();
    isShown(start);
  });

  it("keep later light changes when only the garden is undone", () => {
    const { garden } = gardenStore.get();
    gardenStore.change(EMPTY);
    gardenStore.setLook({ weather: "Snow" });
    gardenStore.undo();
    expect(gardenStore.get().garden).toBe(garden);
    expect(gardenStore.get().look.weather).toBe("Snow");
  });
});

it("has a model for everything on the shelves", () => {
  const kinds = Object.values(SHELVES).flat();
  expect(kinds.toSorted()).toEqual(Object.keys(ITEMS).toSorted());

  for (const kind of kinds) {
    const { radius } = getModel(kind).boundingSphere!;
    expect(radius, kind).toBeGreaterThan(0.1);
    expect(radius, kind).toBeLessThan(2.5);
  }
});

it("has light at every hour", () => {
  for (let hour = 0; hour <= 1; hour += 0.05) {
    const { direction, strength, fill } = getLight(hour);
    expect(direction.y).toBeGreaterThan(0.15);
    expect(strength).toBeGreaterThanOrEqual(0);
    expect(fill).toBeGreaterThan(0);
  }
});
