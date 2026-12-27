/** Saved worlds store these numbers, so they can never change. */
export const Material = {
  EMPTY: 0,
  SAND: 1,
  WATER: 2,
  FIRE: 3,
  LAVA: 4,
  PLANT: 5,
  ACID: 6,
  STONE: 7,
  WOOD: 8,
  OIL: 9,
  SALT: 10,
  POWDER: 11,
  ICE: 12,
  SMOKE: 13,
  STEAM: 14,
  DIRT: 15,
  MUD: 16,
  COAL: 17,
  METAL: 18,
  GLASS: 19,
  SNOW: 20,
  METHANE: 21,
  TNT: 22,
  NITRO: 23,
  C4: 24,
  FUSE: 25,
  SEED: 26,
  FLOWER: 27,
  SPROUT: 28,
  TAP: 29,
  FISH: 30,
  ANT: 31,
} as const;

export type Material = (typeof Material)[keyof typeof Material];

type Kind = "solid" | "powder" | "liquid" | "gas" | "creature";

export type MaterialInfo = {
  name: string;
  /** Each grain gets one of these. */
  colors: string[];
  kind: Kind;
  /** Heavier liquids sink through lighter ones. */
  density?: number;
  /** How far a liquid runs sideways in one step. */
  spread?: number;
  /** How far it blows up. */
  blast?: number;
  burns?: boolean;
};

/** Indexed by material. */
export const MATERIALS: MaterialInfo[] = [
  { name: "Empty", kind: "gas", colors: ["#121210"] },
  {
    name: "Sand",
    kind: "powder",
    colors: ["#e6b85a", "#d5a042", "#f2cb75", "#c5903a"],
  },
  {
    name: "Water",
    kind: "liquid",
    density: 2,
    spread: 6,
    colors: ["#4c9bd8", "#4590cd", "#55a3de"],
  },
  {
    name: "Fire",
    kind: "gas",
    colors: ["#ef7a35", "#f9ae37", "#e54625", "#ffd35d"],
  },
  {
    name: "Lava",
    kind: "liquid",
    density: 4,
    spread: 3,
    colors: ["#e84e2c", "#f46f28", "#c52b1f", "#fa9934"],
  },
  {
    name: "Plant",
    kind: "solid",
    burns: true,
    colors: ["#67a84f", "#4d8b3e", "#80bc5b"],
  },
  {
    name: "Acid",
    kind: "liquid",
    density: 3,
    spread: 6,
    colors: ["#a6c744", "#93b83a", "#b8d350"],
  },
  {
    name: "Stone",
    kind: "solid",
    colors: ["#77736f", "#5d5b59", "#8f8982", "#6c6966"],
  },
  { name: "Wood", kind: "solid", colors: ["#9c6743", "#7e4e33", "#ae774c"] },
  {
    name: "Oil",
    kind: "liquid",
    density: 1,
    spread: 8,
    burns: true,
    colors: ["#6d5643", "#5e4b3b", "#7a614a"],
  },
  { name: "Salt", kind: "powder", colors: ["#d7d7cf", "#f0eee1", "#bec0bb"] },
  {
    name: "Powder",
    kind: "powder",
    blast: 5,
    colors: ["#5b5750", "#444139", "#716a5d"],
  },
  { name: "Ice", kind: "solid", colors: ["#9fd7e5", "#7dbed3", "#bee8ef"] },
  { name: "Smoke", kind: "gas", colors: ["#5b5852", "#746f66", "#484744"] },
  { name: "Steam", kind: "gas", colors: ["#aac3ca", "#c5d8da", "#89aab4"] },
  { name: "Dirt", kind: "powder", colors: ["#8f6945", "#775539", "#a67d52"] },
  {
    name: "Mud",
    kind: "liquid",
    density: 5,
    spread: 2,
    colors: ["#69533d", "#524131", "#7c6246"],
  },
  {
    name: "Coal",
    kind: "powder",
    burns: true,
    colors: ["#3a3938", "#2a2a29", "#4d4a46"],
  },
  { name: "Metal", kind: "solid", colors: ["#9da4a6", "#7f878b", "#bac0c0"] },
  { name: "Glass", kind: "solid", colors: ["#8fc6c5", "#71aaae", "#b5dcd8"] },
  { name: "Snow", kind: "powder", colors: ["#e7f3f2", "#cfe3e8", "#f8fbf7"] },
  {
    name: "Methane",
    kind: "gas",
    blast: 9,
    colors: ["#8a91b8", "#6c749e", "#a4a7c7"],
  },
  {
    name: "TNT",
    kind: "solid",
    blast: 14,
    colors: ["#cf3f32", "#a52b25", "#e8533c"],
  },
  {
    name: "Nitro",
    kind: "liquid",
    density: 3.5,
    spread: 6,
    blast: 11,
    colors: ["#e2aa38", "#bf8424", "#f2c95b"],
  },
  {
    name: "C4",
    kind: "solid",
    blast: 32,
    colors: ["#d8d3b8", "#b7b89d", "#ebe4ca"],
  },
  {
    name: "Fuse",
    kind: "solid",
    burns: true,
    colors: ["#b57e46", "#915b30", "#cc9952"],
  },
  {
    name: "Seed",
    kind: "powder",
    burns: true,
    colors: ["#9b66d1", "#7c4db4", "#b885e1"],
  },
  {
    name: "Flower",
    kind: "solid",
    burns: true,
    colors: ["#ec678c", "#b569d6", "#f1b946", "#6ab5e5", "#ee7e4f"],
  },
  {
    name: "Sprout",
    kind: "solid",
    burns: true,
    colors: ["#74bc5b", "#539b44", "#91cf69"],
  },
  { name: "Tap", kind: "solid", colors: ["#c9ced0", "#a7aeb2"] },
  {
    name: "Fish",
    kind: "creature",
    colors: ["#ff8a3c", "#ffb05c", "#f4f0e6"],
  },
  { name: "Ant", kind: "creature", colors: ["#b3262b", "#8e1c22"] },
];

/** Answers a yes-or-no question for every material ahead of time. */
export const createTable = (
  test: (info: MaterialInfo, material: Material) => boolean,
) =>
  Uint8Array.from(MATERIALS, (info, material) =>
    test(info, material as Material) ? 1 : 0,
  );

const isOneOf = (...materials: Material[]) =>
  createTable((_, material) => materials.includes(material));

export const IS_LIQUID = createTable(({ kind }) => kind === "liquid");
export const IS_GAS = createTable(
  ({ kind }, material) => kind === "gas" && material !== Material.EMPTY,
);
/** Things that leave room for whatever wants to move in. */
export const IS_OPEN = createTable(({ kind }) => kind === "gas");
export const IS_HOT = isOneOf(Material.FIRE, Material.LAVA);
export const IS_GREEN = isOneOf(
  Material.PLANT,
  Material.FLOWER,
  Material.SPROUT,
);
export const IS_FOOD = isOneOf(
  Material.PLANT,
  Material.FLOWER,
  Material.SPROUT,
  Material.SEED,
);
export const IS_WATERY = isOneOf(Material.WATER, Material.ICE, Material.SNOW);
export const IS_EXPLOSIVE = createTable(({ blast }) => blast !== undefined);
/** Anything a flame, lava, or hot metal sets off. Wood takes a real fire. */
export const IS_FUEL = createTable(
  ({ blast, burns }) => blast !== undefined || burns === true,
);
