/** Pixel art as text. Every letter is a color, and dots are empty. */
export type Sprite = { x: number; y: number; rows: string[] };

export const INKS: Record<string, string> = {
  k: "#263238",
  K: "#47545a",
  b: "#78350f",
  B: "#a8622a",
  y: "#eab308",
  Y: "#fde68a",
  r: "#c43d55",
  R: "#ec7f94",
  p: "#4338ca",
  P: "#818cf8",
  w: "#eceee6",
  W: "#b7bdb4",
  f: "#e27396",
  l: "#4d7c0f",
  m: "#ec4899",
  M: "#be185d",
  c: "#52a8bd",
  C: "#b9ecf5",
  o: "#f97316",
};

const belly = Array<string>(8).fill(".sssLLLLLLLLLLLLLLsss.");

/** Drawn in the colors of its skin: dark ears, a body, and a light belly. */
export const BODY: Sprite = {
  x: 5,
  y: 6,
  rows: [
    "DDDD..............DDDD",
    "DDDD..............DDDD",
    "DDDD..............DDDD",
    "DDDssssssssssssssssDDD",
    "DssssssssssssssssssssD",
    ".ssssssssssssssssssss.",
    ".ssssssssssssssssssss.",
    ".ssssssssssssssssssss.",
    ".ssssssssssssssssssss.",
    ".sssssLLLLLLLLLLsssss.",
    ...belly,
    ".sssssLLLLLLLLLLsssss.",
    "...ssssssssssssssss...",
    "...ssssssssssssssss...",
  ],
};

export const EYES = {
  open: {
    x: 9,
    y: 11,
    rows: [
      "wkk........wkk",
      "wkk........wkk",
      "kkk........kkk",
      "kkk........kkk",
    ],
  },
  closed: { x: 9, y: 13, rows: ["kkkk......kkkk"] },
  happy: { x: 9, y: 12, rows: [".kk........kk.", "k..k......k..k"] },
  gone: {
    x: 9,
    y: 11,
    rows: ["k.k........k.k", ".k..........k.", "k.k........k.k"],
  },
};

export const MOUTHS = {
  smile: { x: 14, y: 17, rows: ["k..k", ".kk."] },
  frown: { x: 14, y: 17, rows: [".kk.", "k..k"] },
  open: { x: 14, y: 17, rows: ["kkkk", "krrk", ".kk."] },
};

export const DIRT: Sprite = {
  x: 7,
  y: 12,
  rows: [
    "...............BB",
    "...............B.",
    ".BB..............",
    "..B..............",
    ".................",
    "...........BB....",
    "............BB...",
    "...B.............",
    "...BB............",
  ],
};

export const TREATS: Sprite[] = [
  {
    x: 1,
    y: 0,
    rows: [
      "....bl..",
      "..rrrrr.",
      ".rRrrrrr",
      ".rrrrrrr",
      ".rrrrrrr",
      "..rrrrr.",
      "...r.r..",
    ],
  },
  {
    x: 0,
    y: 1,
    rows: [
      "..oooo...o",
      ".oooooo.oo",
      "okoooooooo",
      ".oooooo.oo",
      "..oooo...o",
    ],
  },
];

export const SPIDER: Sprite = {
  x: 0,
  y: 1,
  rows: [
    "k.k....k.k",
    ".k.kkkk.k.",
    "..kkkkkk..",
    "k.kwkkwk.k",
    ".k.kkkk.k.",
    "k........k",
  ],
};

const icon = (...rows: string[]): Sprite => ({ x: 0, y: 0, rows });

export const ICONS = {
  feed: icon(
    ".....bl....",
    ".....b.ll..",
    "..rrr.rrr..",
    ".rRRrrrrrr.",
    ".rRrrrrrrr.",
    ".rRrrrrrrr.",
    ".rrrrrrrrr.",
    ".rrrrrrrrr.",
    "..rrrrrrr..",
    "...rr.rr...",
  ),
  cuddle: icon(
    "...........",
    "..ff...ff..",
    ".fRRf.ffff.",
    ".fRffffffM.",
    ".fffffffMM.",
    ".fffffffMM.",
    "..fffffMM..",
    "...fffMM...",
    "....fMM....",
    ".....M.....",
  ),
  sleep: icon(
    "...yyyy....",
    "..yYYy.....",
    ".yYYy......",
    ".yYYy......",
    ".yYYy....y.",
    ".yYYYy..yy.",
    ".yyYYYyyYy.",
    "..yyYYYYy..",
    "...yyyyy...",
    "...........",
  ),
  clean: icon(
    ".....c.....",
    ".....c.....",
    "....ccc....",
    "....cCc....",
    "...cCccc...",
    "..cCCcccc..",
    "..cCccccc..",
    "..cCccccc..",
    "..ccccccc..",
    "...ccccc...",
  ),
  catch: icon(
    "...rrwww...",
    "..rrrwwww..",
    ".rrrrwwwwy.",
    ".rrrrwwwyy.",
    ".crrrwwyyy.",
    ".cccrwyyyy.",
    ".ccccccyyy.",
    ".cccccccyy.",
    "..cccccc...",
    "...cccc....",
  ),
  style: icon(
    "...pppppp..",
    "...pPpppp..",
    "...pPpppp..",
    "...pPpppp..",
    "...pPpppp..",
    "...yyyyyy..",
    "...pppppp..",
    ".pppppppppp",
    ".pPPPPPPPPp",
    "..pppppppp.",
  ),
  egg: icon(
    "....www....",
    "...wwwww...",
    "..wwfwwww..",
    "..wfffwww..",
    ".wwwfwwwWw.",
    ".wwwwwwcWw.",
    ".wwwwwcccW.",
    ".wwyywwcWW.",
    "..wyywwWW..",
    "...wWWWW...",
  ),
  gear: icon(
    "....#.#....",
    "..#.###.#..",
    "...#####...",
    "..###.###..",
    ".###...###.",
    "..###.###..",
    "...#####...",
    "..#.###.#..",
    "....#.#....",
  ),
  play: icon(
    "..##.......",
    "..####.....",
    "..######...",
    "..########.",
    "..########.",
    "..######...",
    "..####.....",
    "..##.......",
  ),
  again: icon(
    "...####..#.",
    "..#....#.#.",
    ".#......##.",
    ".#.....###.",
    ".#.........",
    ".#.......#.",
    "..#.....#..",
    "...#####...",
  ),
  home: icon(
    ".....#.....",
    "....###....",
    "...#####...",
    "..#######..",
    ".#########.",
    "..###.###..",
    "..##...##..",
    "..##...##..",
  ),
  cup: icon("yyYyyyy", "y.Yyy.y", ".yYyyy.", "..yyy..", "...y...", "..yyy.."),
  volume: icon("....#", "..###", "#####", "#####", "#####", "..###", "....#"),
};

export const HEART = icon(".R.R.", "RwRRR", "RRRRR", ".RRR.", "..R..");
export const BUBBLE = icon(".CCC.", "CwC.C", "C...C", "C...C", ".CCC.");
export const SLEEPY = icon("YYYY", "..Y.", ".Y..", "YYYY");
export const STAR = icon("...y...", "..yYy..", "yyYYYyy", ".yYYYy.", ".yy.yy.");
export const ARROW = icon("...#", "..##", ".###", "..##", "...#");
export const CLOUD = icon(
  "......####..........",
  "....########..###...",
  "..##############.##.",
  ".###################",
  "####################",
  ".##################.",
);

/** The pet, small enough to dig a tunnel. Uses the letters of BODY. */
export const MINI_BODY = icon(
  "DD........DD",
  "DDssssssssDD",
  "DssssssssssD",
  ".ssssssssss.",
  ".ssssssssss.",
  ".ssLLLLLLss.",
  ".ssLLLLLLss.",
  ".ssLLLLLLss.",
  ".ssLLLLLLss.",
  "..ssssssss..",
  "..DD....DD..",
);
export const MINI_FACE = icon("wk....wk", "kk....kk", "...kk...");
