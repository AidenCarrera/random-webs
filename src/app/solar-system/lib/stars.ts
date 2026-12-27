type Star = {
  name: string;
  /** Compared to the Sun. */
  mass: number;
  light: number;
  /** Radius in the scene. */
  size: number;
  /** From the darkest spots to the brightest. */
  colors: [string, string, string];
  /** What it casts on the planets. */
  shine: string;
};

const star = (options: Star) => options;

export const STARS = {
  dwarf: star({
    name: "Red dwarf",
    mass: 0.09,
    light: 0.0006,
    size: 3,
    colors: ["#5c0a02", "#f04a16", "#ffb27a"],
    shine: "#ffb48c",
  }),
  sun: star({
    name: "Sun",
    mass: 1,
    light: 1,
    size: 5,
    colors: ["#b23c05", "#ff9a2e", "#fff0c4"],
    shine: "#fff1dc",
  }),
  blue: star({
    name: "Blue star",
    mass: 3,
    light: 40,
    size: 7,
    colors: ["#1d4fd8", "#7db4ff", "#f3f9ff"],
    shine: "#d2e4ff",
  }),
  hole: star({
    name: "Black hole",
    mass: 8,
    light: 0,
    size: 2,
    colors: ["#8a2f08", "#ff9a4a", "#ffe9c8"],
    shine: "#ffc896",
  }),
};

export type StarName = keyof typeof STARS;
export const STAR_NAMES = Object.keys(STARS) as StarName[];
