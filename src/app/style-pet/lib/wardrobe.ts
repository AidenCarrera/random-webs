import type { Sprite } from "./sprites";

type Item = Sprite & {
  /** Unlocks at this level. */
  level: number;
  isBehind?: boolean;
};

type Skin = {
  label: string;
  level: number;
  dark: string;
  base: string;
  light: string;
};

export const SKINS = {
  "cyber-cyan": {
    label: "CYAN",
    level: 1,
    dark: "#0891b2",
    base: "#06b6d4",
    light: "#22d3ee",
  },
  "neon-pink": {
    label: "PINK",
    level: 1,
    dark: "#db2777",
    base: "#ec4899",
    light: "#f472b6",
  },
  "gameboy-olive": {
    label: "OLIVE",
    level: 1,
    dark: "#657a42",
    base: "#8da45e",
    light: "#b6c779",
  },
  "golden-orange": {
    label: "ORANGE",
    level: 2,
    dark: "#ea580c",
    base: "#f97316",
    light: "#fb923c",
  },
  "ocean-blue": {
    label: "OCEAN",
    level: 2,
    dark: "#285f89",
    base: "#3b82b5",
    light: "#67a9cf",
  },
  "slime-green": {
    label: "GREEN",
    level: 3,
    dark: "#16a34a",
    base: "#22c55e",
    light: "#4ade80",
  },
  lavender: {
    label: "LAVENDER",
    level: 3,
    dark: "#7562a4",
    base: "#9b87c7",
    light: "#c0afe0",
  },
  peach: {
    label: "PEACH",
    level: 4,
    dark: "#bf684c",
    base: "#e99472",
    light: "#f3b49a",
  },
  "moon-gray": {
    label: "MOON GRAY",
    level: 4,
    dark: "#6c7675",
    base: "#9aa3a1",
    light: "#c3cac5",
  },
  "berry-purple": {
    label: "BERRY",
    level: 5,
    dark: "#66375e",
    base: "#8f4f83",
    light: "#bd79ae",
  },
} satisfies Record<string, Skin>;

export const HATS = {
  NONE: { level: 1, x: 0, y: 0, rows: [] },
  COWBOY: {
    level: 1,
    x: 5,
    y: 1,
    rows: [
      "......bbbb..bbbb......",
      "......bBBbbbbBBb......",
      ".....bbBBBBBBBBbb.....",
      ".....bBBBBBBBBBBb.....",
      ".....yyyyyyyyyyyy.....",
      "b...bbbbbbbbbbbbbb...b",
      "bbbbbbBBBBBBBBBBbbbbbb",
      ".bbbbbbbbbbbbbbbbbbbb.",
    ],
  },
  BEANIE: {
    level: 1,
    x: 7,
    y: 0,
    rows: [
      ".......wwww.......",
      "......wwwwww......",
      ".......wwww.......",
      ".....rrrrrrrr.....",
      "...rrrrRRRRrrrr...",
      "..rrrrRRRRRRrrrr..",
      "..rrrRRRRRRRRrrr..",
      ".wWwWwWwWwWwWwWwW.",
      ".wWwWwWwWwWwWwWwW.",
    ],
  },
  CROWN: {
    level: 2,
    x: 8,
    y: 1,
    rows: [
      ".......yy.......",
      "y......yy......y",
      "yy....yyyy....yy",
      "yyy..yyYYyy..yyy",
      "yyyyyyYrRYyyyyyy",
      "yyPyyyYrrYyyyPyy",
      "yyyyyyyyyyyyyyyy",
      "YYYYYYYYYYYYYYYY",
    ],
  },
  PARTY: {
    level: 2,
    x: 9,
    y: 0,
    rows: [
      "......YY......",
      ".....yYYy.....",
      "......rr......",
      ".....rrRr.....",
      ".....CrRC.....",
      "....rCCRRC....",
      "....rrrCCr....",
      "...CCrrRrCC...",
      "...rrCCRRrr...",
      "..yyyyyyyyyy..",
    ],
  },
  WIZARD: {
    level: 3,
    x: 6,
    y: -3,
    rows: [
      ".............ppp....",
      "...........pppp.....",
      "..........pppP......",
      ".........ppppP......",
      ".........pYpPP......",
      "........pYYYpP......",
      ".......pppYppPP.....",
      ".......pppppYPP.....",
      "......pppppppPPP....",
      "......yyyyyyyyyy....",
      ".pppppppppppppPPPPP.",
      "pppppppppppppPPPPPPP",
    ],
  },
  FLOWER: {
    level: 3,
    x: 18,
    y: 2,
    rows: [
      "..ff.ff..",
      ".fffffff.",
      ".ffYYYff.",
      "..fYyYf..",
      ".ffYYYff.",
      "lfffffff.",
      "llff.ff..",
      ".l.......",
    ],
  },
  BOW: {
    level: 4,
    x: 9,
    y: 3,
    rows: [
      "mmm........mmm",
      "mmmmm....mmmmm",
      "mMmmmmMMmmmmMm",
      "mMMmmmMMmmmMMm",
      "mMmmmmMMmmmmMm",
      "mmmmm....mmmmm",
      "mmm........mmm",
    ],
  },
  TOPHAT: {
    level: 4,
    x: 6,
    y: 0,
    rows: [
      ".....kkkkkkkkkk.....",
      ".....kkKkkkkkkk.....",
      ".....kkKkkkkkkk.....",
      ".....kkKkkkkkkk.....",
      ".....kkKkkkkkkk.....",
      ".....kkKkkkkkkk.....",
      ".....rrRrrrrrrr.....",
      ".....rrRrrrrrrr.....",
      "..kkkkkkkkkkkkkkkk..",
      ".kkkKKKKKKKKKKKkkkk.",
    ],
  },
  CHEF: {
    level: 5,
    x: 7,
    y: -1,
    rows: [
      ".....wwww.www.....",
      "...wwwwwwwwwwww...",
      "..wwwwwwwwwwwwww..",
      "..wwwwwwwwwwwwWw..",
      "..wwwwwwwwwwwwWw..",
      "...wwWwwWwwWwWw...",
      "....wWwwWwwWww....",
      "....wWwwWwwWww....",
      "....wwwwwwwwww....",
      "....WWWWWWWWWW....",
    ],
  },
  PIRATE: {
    level: 5,
    x: 5,
    y: 0,
    rows: [
      "........kkkkkk........",
      "......kkkkkkkkkk......",
      "....kkkkkwwwwkkkkk....",
      "...kkkkkkwkkwkkkkkk...",
      "..kkkkkkkwwwwkkkkkkk..",
      ".kkkkkwkkkwwkkkwkkkkk.",
      "kkkkkkkwwkkkkwwkkkkkkk",
      "kkykkkkkkwwwwkkkkkkykk",
      "yyyyyyyyyyyyyyyyyyyyyy",
    ],
  },
  SPACE: {
    level: 6,
    x: 4,
    y: 0,
    rows: [
      "...........rr...........",
      "...........WW...........",
      "......wwwwwwwwwwww......",
      "....wwwwwwwwwwwwwwWW....",
      "...wwwwwwwwwwwwwwwwWW...",
      "..wwwccccccccccccccWWW..",
      "..wwcCCccccccccccccWWW..",
      ".wwwcCcccccccccccccWWWW.",
      ".wwwwccccccccccccccWWWW.",
      ".wwwwwwwwwwwwwwwwwWWWWW.",
    ],
  },
} satisfies Record<string, Item>;

export const ACCESSORIES = {
  NONE: { level: 1, x: 0, y: 0, rows: [] },
  SHADES: {
    level: 1,
    x: 6,
    y: 11,
    rows: [
      "kkkkkkkkkkkkkkkkkkkk",
      "kkKKkkkk....kkKKkkkk",
      ".kKkkkkk....kKkkkkk.",
      "..kkkkk......kkkkk..",
    ],
  },
  SCARF: {
    level: 1,
    x: 5,
    y: 21,
    rows: [
      ".rrrrrrrrrrrrrrrrrrrr.",
      "rRRrrRRrrRRrrRRrrRRrrr",
      "rrrrrrrrrrrrrrrrrrrrrr",
      "..............rrrr....",
      "..............rRRr....",
      "..............rrrr....",
      "..............R.RR....",
    ],
  },
  BOWTIE: {
    level: 2,
    x: 10,
    y: 21,
    rows: [
      "rr........rr",
      "rrrr.yy.rrrr",
      "rRrrryyrrrRr",
      "rrrr.yy.rrrr",
      "rr........rr",
    ],
  },
  MONOCLE: {
    level: 2,
    x: 18,
    y: 9,
    rows: [
      "..yyy...",
      ".yCCCy..",
      "yC...Cy.",
      "yC...Cy.",
      "yC...Cy.",
      ".yCCCy..",
      "..yyyy..",
      ".....y..",
      "......y.",
      "......y.",
      ".....y..",
    ],
  },
  HALO: {
    level: 3,
    x: 8,
    y: -3,
    rows: [
      "....YYYYYYYY....",
      ".YYY........YYY.",
      "Yy............yY",
      ".yyy........yyy.",
      "....yyyyyyyy....",
    ],
  },
  HEADPHONES: {
    level: 3,
    x: 3,
    y: 4,
    rows: [
      "........kkkkkkkkkk........",
      ".....kkkkKKKKKKKKkkkk.....",
      "....kkk............kkk....",
      "...kk................kk...",
      "..kk..................kk..",
      "..kk..................kk..",
      ".rrk..................krr.",
      "rrrk..................krrr",
      "rrrk..................krrr",
      "rrrk..................krrr",
      "rrrk..................krrr",
      ".rrk..................krr.",
    ],
  },
  WINGS: {
    level: 4,
    isBehind: true,
    x: -1,
    y: 11,
    rows: [
      "ww..............................ww",
      "wwww..........................wwww",
      "Wwwwww......................wwwwwW",
      ".Wwwwwww..................wwwwwwW.",
      "WWWwwwww..................wwwwwWWW",
      ".WWwwwww..................wwwwwWW.",
      "..WWwwww..................wwwwWW..",
      "...WWwww..................wwwWW...",
      "....WWWw..................wWWW....",
    ],
  },
  MUSTACHE: {
    level: 4,
    x: 9,
    y: 17,
    rows: [
      "....bb..bb....",
      "..bbbbbbbbbb..",
      "bbbbbb..bbbbbb",
      "bbbb......bbbb",
    ],
  },
  EARRINGS: {
    level: 5,
    x: 4,
    y: 11,
    rows: [
      ".y....................y.",
      "yYy..................yYy",
      ".y....................y.",
    ],
  },
} satisfies Record<string, Item>;

export type SkinName = keyof typeof SKINS;
export type HatName = keyof typeof HATS;
export type AccessoryName = keyof typeof ACCESSORIES;

/** What a new level adds to the wardrobe. */
export const LEVEL_REWARDS: Record<number, string> = {
  2: "ROYAL SET",
  3: "MAGIC SET",
  4: "FANCY SET",
  5: "CHEF + PIRATE",
  6: "SPACE HELMET",
};

/** The things a pet of this level may wear, in order. */
export const getUnlocked = <Name extends string>(
  items: Record<Name, { level: number }>,
  level: number,
) =>
  (Object.keys(items) as Name[]).filter((name) => items[name].level <= level);
