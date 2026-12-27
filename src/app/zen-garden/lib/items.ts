type ItemInfo = {
  name: string;
  /** Small enough to paint across the ground in one drag. */
  isScattered?: boolean;
  /** Lives on water, and brings a puddle along when there is none. */
  floats?: boolean;
  /** Lights up after dark. */
  isLamp?: boolean;
};

const items = {
  maple: { name: "Maple" },
  pine: { name: "Pine" },
  cherry: { name: "Cherry tree" },
  willow: { name: "Willow" },
  bamboo: { name: "Bamboo" },
  azalea: { name: "Azalea" },
  iris: { name: "Iris", isScattered: true },
  reeds: { name: "Silver grass", isScattered: true },
  moss: { name: "Moss", isScattered: true },
  mushrooms: { name: "Mushrooms", isScattered: true },
  lotus: { name: "Lotus", floats: true, isScattered: true },

  boulder: { name: "Boulder" },
  standing: { name: "Standing stone" },
  resting: { name: "Resting stone" },
  cairn: { name: "Stacked stones" },
  step: { name: "Stepping stone" },
  pebbles: { name: "Pebbles", isScattered: true },

  lantern: { name: "Stone lantern", isLamp: true },
  andon: { name: "Paper lantern", isLamp: true },
  torii: { name: "Torii" },
  bridge: { name: "Bridge" },
  pagoda: { name: "Pagoda", isLamp: true },
  fountain: { name: "Bamboo fountain" },
  bell: { name: "Bell" },
  tea: { name: "Tea" },

  koi: { name: "Koi", floats: true },
  duck: { name: "Mandarin duck", floats: true },
  crane: { name: "Crane" },
  turtle: { name: "Turtle" },
  frog: { name: "Frog" },
  butterfly: { name: "Butterfly" },
  cat: { name: "Cat" },
} satisfies Record<string, ItemInfo>;

export type ItemKind = keyof typeof items;

export const ITEMS: Record<ItemKind, ItemInfo> = items;

export const isItemKind = (value: unknown): value is ItemKind =>
  typeof value === "string" && Object.hasOwn(items, value);

export type ShelfName = "Plants" | "Stones" | "Objects" | "Animals";

// prettier-ignore
export const SHELVES: Record<ShelfName, ItemKind[]> = {
  Plants: ["maple", "pine", "cherry", "willow", "bamboo", "azalea", "iris", "reeds", "moss", "mushrooms", "lotus"],
  Stones: ["boulder", "standing", "resting", "cairn", "step", "pebbles"],
  Objects: ["lantern", "andon", "torii", "bridge", "pagoda", "fountain", "bell", "tea"],
  Animals: ["koi", "duck", "crane", "turtle", "frog", "butterfly", "cat"],
};

export const isStone = (kind: ItemKind) => SHELVES.Stones.includes(kind);
export const isAnimal = (kind: ItemKind) => SHELVES.Animals.includes(kind);
