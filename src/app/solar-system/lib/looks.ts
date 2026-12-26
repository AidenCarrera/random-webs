type Look = {
  name: string;
  /** Tints the orbit and the air around the edge of the planet. */
  color: string;
  /** An image to wrap around it. Worlds without one get painted by a shader. */
  image?: string;
  /** Which painter in the shader makes it. */
  painter?: number;
  /** How thick the air is, from 0 to 1. */
  air: number;
  /** How far hills stand out. */
  relief: number;
  /** Degrees that its axis leans. */
  lean: number;
  /** Turns per second when time runs at its normal pace. */
  spin: number;
  clouds?: number;
  hasSea?: boolean;
  hasLava?: boolean;
  hasCities?: boolean;
};

const look = (options: Look) => options;

export const LOOKS = {
  ocean: look({
    name: "Ocean",
    color: "#62c3e8",
    painter: 0,
    air: 1,
    relief: 0.5,
    lean: 16,
    spin: 0.03,
    clouds: 0.8,
    hasSea: true,
  }),
  gas: look({
    name: "Gas",
    color: "#d9a7d6",
    painter: 1,
    air: 0.6,
    relief: 0,
    lean: 12,
    spin: 0.06,
  }),
  lava: look({
    name: "Lava",
    color: "#ff7a3d",
    painter: 2,
    air: 0.5,
    relief: 1,
    lean: 8,
    spin: 0.02,
    hasLava: true,
  }),
  ice: look({
    name: "Ice",
    color: "#bfe3ff",
    painter: 3,
    air: 0.5,
    relief: 0.5,
    lean: 20,
    spin: 0.025,
  }),
  dune: look({
    name: "Dune",
    color: "#f0b46a",
    painter: 4,
    air: 0.6,
    relief: 1,
    lean: 18,
    spin: 0.03,
  }),
  mercury: look({
    name: "Mercury",
    color: "#b3a79b",
    image: "mercury",
    air: 0,
    relief: 1,
    lean: 0,
    spin: 0.01,
  }),
  venus: look({
    name: "Venus",
    color: "#e8b878",
    image: "venus",
    air: 0.7,
    relief: 0.3,
    lean: 3,
    spin: -0.01,
  }),
  earth: look({
    name: "Earth",
    color: "#6ea8ff",
    image: "earth",
    air: 1,
    relief: 0.25,
    lean: 23,
    spin: 0.035,
    clouds: 1,
    hasSea: true,
    hasCities: true,
  }),
  moon: look({
    name: "Moon",
    color: "#c9c6c0",
    image: "moon",
    air: 0,
    relief: 1,
    lean: 6,
    spin: 0.01,
  }),
  mars: look({
    name: "Mars",
    color: "#e0855a",
    image: "mars",
    air: 0.35,
    relief: 0.8,
    lean: 25,
    spin: 0.035,
  }),
  jupiter: look({
    name: "Jupiter",
    color: "#e2bf97",
    image: "jupiter",
    air: 0.3,
    relief: 0,
    lean: 3,
    spin: 0.06,
  }),
  saturn: look({
    name: "Saturn",
    color: "#eed9a4",
    image: "saturn",
    air: 0.3,
    relief: 0,
    lean: 27,
    spin: 0.06,
  }),
  uranus: look({
    name: "Uranus",
    color: "#9fe0e4",
    image: "uranus",
    air: 0.6,
    relief: 0,
    lean: 98,
    spin: 0.04,
  }),
  neptune: look({
    name: "Neptune",
    color: "#5d83ff",
    image: "neptune",
    air: 0.7,
    relief: 0,
    lean: 28,
    spin: 0.04,
  }),
};

export type LookName = keyof typeof LOOKS;
export const LOOK_NAMES = Object.keys(LOOKS) as LookName[];

export const isInvented = (name: LookName) => LOOKS[name].painter !== undefined;
