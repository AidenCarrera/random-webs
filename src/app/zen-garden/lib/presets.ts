import type { Garden, Item, Mark } from "./garden";
import type { ItemKind } from "./items";
import type { Look } from "./look";

type Placement = [
  kind: ItemKind,
  x: number,
  z: number,
  size?: number,
  turn?: number,
];

const arrange = (name: string, placements: Placement[]) =>
  placements.map(([kind, x, z, size = 1, turn = 0], index): Item => ({
    id: `${name}-${index}`,
    kind,
    x,
    z,
    size,
    turn,
  }));

/** A few stones on untouched sand. The raking is left to the visitor. */
export const STARTER: Garden = {
  marks: [],
  items: arrange("starter", [
    ["boulder", -1.3, 0.3, 1, 0.5],
    ["standing", -2.35, -0.55, 0.95, 0.2],
    ["resting", 1.6, 2.6, 0.7, 0.5],
    ["maple", 2.1, -3.6, 1.1],
    ["moss", -0.5, 1.05, 0.75, 1],
  ]),
};

type Preset = {
  name: string;
  /** Whose picture stands for the garden. */
  portrait: ItemKind;
  garden: Garden;
  look: Look;
};

const pour = (width: number, points: [number, number][]): Mark => ({
  kind: "water",
  points,
  width,
});

/** Finished gardens to start from, also without any raking. */
// prettier-ignore
export const PRESETS: Preset[] = [
  {
    name: "Koi pond",
    portrait: "koi",
    look: { sand: "white", weather: "Clear", hour: 0.3 },
    garden: {
      marks: [pour(5.2, [[-1.7, 0.3], [0, -0.3], [1.6, 0.2]])],
      items: arrange("pond", [
        ["willow", -3.7, -2.6, 1.15, 0.4],
        ["boulder", 3.8, -1.3, 0.9, 1.2],
        ["resting", 4.3, 0.2, 0.7, 2.2],
        ["iris", 2.7, -2.4, 1, 0.3],
        ["iris", 2.1, -2.7, 0.85, 2],
        ["reeds", -4.3, 0.9, 1.05, 1],
        ["reeds", -3.9, 1.6, 0.85, 3],
        ["koi", -1.7, 0.3, 1, 0.5],
        ["koi", -0.4, 0.3, 0.9, 2.4],
        ["koi", 1.3, 0.3, 1.05, 4],
        ["lotus", 1.9, -0.8, 1, 0.6],
        ["lotus", 2.5, -0.2, 0.75, 2.6],
        ["lotus", -2.6, 1.1, 0.85, 1.4],
        ["duck", 0.3, -1, 0.9, 3],
        ["cat", 2.6, 2.7, 0.9, 3.6],
      ]),
    },
  },
  {
    name: "Bamboo path",
    portrait: "bamboo",
    look: { sand: "matcha", weather: "Clear", hour: 0.48 },
    garden: {
      marks: [],
      items: arrange("bamboo", [
        ["bamboo", -3.9, -2.6, 1.15, 0.2],
        ["bamboo", -2.6, -3.3, 1.25, 1.4],
        ["bamboo", -4.3, -1, 1, 2.6],
        ["bamboo", 2.7, -3.4, 1.2, 3.1],
        ["bamboo", 4, -2.5, 1.1, 4.2],
        ["bamboo", 4.5, -0.9, 1, 5],
        ["step", 0.1, -3.4, 0.9, 0.3],
        ["step", 0.5, -2.2, 0.95, 1.1],
        ["step", 0.1, -1, 1, 2],
        ["step", -0.5, 0.2, 1.05, 2.9],
        ["step", -0.3, 1.5, 1.1, 4],
        ["step", 0.4, 2.8, 1.1, 5],
        ["fountain", 2.5, 0.6, 1.1, 0.3],
        ["lantern", -2.3, -0.7, 1, 0.2],
        ["moss", -2.7, 0.5, 1, 0.7],
        ["moss", -1.9, 1, 0.7, 2],
        ["moss", 1.7, 1.7, 0.8, 3],
        ["frog", 2.9, 2.1, 0.9, 5.6],
      ]),
    },
  },
  {
    name: "Blossoms",
    portrait: "cherry",
    look: { sand: "white", weather: "Petals", hour: 0.12 },
    garden: {
      marks: [],
      items: arrange("blossoms", [
        ["cherry", -2.7, -1.9, 1.3, 0.5],
        ["cherry", 3.1, -3, 1.1, 2.2],
        ["azalea", -4.4, -0.2, 0.9, 1],
        ["azalea", 4.2, -1.1, 0.8, 3],
        ["tea", 0.4, 0.8, 1.1, 0.4],
        ["andon", 1.9, -0.6, 0.9, 0.3],
        ["resting", -2.2, 1.4, 0.8, 0.4],
        ["cat", -0.9, 1.7, 0.9, 1],
        ["butterfly", 2.7, 1.4, 1, 1.5],
      ]),
    },
  },
  {
    name: "Lanterns",
    portrait: "lantern",
    look: { sand: "black", weather: "Clear", hour: 0.95 },
    garden: {
      marks: [],
      items: arrange("lanterns", [
        ["pagoda", 0.3, -2.9, 1.2, 0.4],
        ["pine", -3.7, -2.3, 1.15, 0.6],
        ["maple", 3.9, -2.6, 1, 2],
        ["lantern", -1.8, -0.5, 1],
        ["lantern", 2.3, -0.5, 1],
        ["andon", -2.8, 1.7, 0.9, 0.3],
        ["andon", 3.2, 1.7, 0.9, 0.7],
        ["step", 0.3, -0.6, 1, 0.4],
        ["step", 0.1, 0.7, 1, 1.8],
        ["step", 0.4, 2, 1.05, 3],
        ["bell", -4.4, 0.4, 0.9, 0.5],
        ["butterfly", 1.7, 1.2, 0.9, 2],
      ]),
    },
  },
  {
    name: "First snow",
    portrait: "torii",
    look: { sand: "white", weather: "Snow", hour: 0.08 },
    garden: {
      marks: [],
      items: arrange("snow", [
        ["torii", 0, -1.5, 1.25],
        ["pine", -3.5, -2.7, 1.3, 0.3],
        ["pine", 3.4, -3.3, 1.1, 2.4],
        ["pine", 4.4, -1.5, 0.85, 4],
        ["lantern", -2.3, 0.4, 1, 0.2],
        ["crane", 2.3, 0.7, 1.05, 5.2],
        ["crane", 3.2, 1.4, 0.9, 4.4],
        ["cairn", -3.3, 1.8, 0.9, 1],
      ]),
    },
  },
  {
    name: "Rainy creek",
    portrait: "bridge",
    look: { sand: "clay", weather: "Rain", hour: 0.62 },
    garden: {
      marks: [pour(2.7, [[-1.6, -15], [-0.9, -6], [0.5, -2.8], [0, 0], [-0.9, 3], [0.4, 7], [0, 15]])],
      items: arrange("creek", [
        ["bridge", 0, 0, 1.1],
        ["maple", -3, -2.3, 1.2, 0.8],
        ["maple", 3.6, -3, 1, 2.8],
        ["boulder", 2.8, 1.5, 0.8, 0.4],
        ["moss", 1.9, 2.2, 0.8, 1],
        ["mushrooms", -3.2, 0.9, 1, 0.6],
        ["mushrooms", -2.7, 1.5, 0.7, 2],
        ["frog", -2.2, 2.4, 0.9, 0.7],
        ["reeds", 2.3, -1.7, 0.9, 1.2],
        ["koi", -0.8, 2.8, 0.7, 1],
        ["andon", 2.5, -0.3, 0.8, 0.4],
      ]),
    },
  },
];
