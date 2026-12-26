import { isInvented, LOOK_NAMES, type LookName } from "./looks";
import { STARS, type StarName } from "./stars";
import { findRoom, LIMITS, type Planet, type System } from "./system";

type PlanetOptions = Partial<Planet> &
  Pick<Planet, "name" | "look" | "size" | "distance">;

const planet = (options: PlanetOptions): Planet => ({
  id: options.name.toLowerCase(),
  hue: 0,
  seed: 0,
  stretch: 0,
  tilt: 0,
  facing: 0,
  start: 0,
  hasRings: false,
  moons: 0,
  ...options,
});

/** Where the real planets are and how they move, from NASA's figures. */
const SOLAR_SYSTEM: System = {
  name: "Solar System",
  star: "sun",
  mass: 1,
  light: 1,
  spread: 1,
  hasBelt: true,
  planets: [
    planet({
      name: "Mercury",
      look: "mercury",
      size: 0.383,
      distance: 0.3871,
      stretch: 0.2056,
      tilt: 7,
      facing: 77.46,
      start: 252.25,
    }),
    planet({
      name: "Venus",
      look: "venus",
      size: 0.949,
      distance: 0.7233,
      stretch: 0.0068,
      tilt: 3.4,
      facing: 131.53,
      start: 181.98,
    }),
    planet({
      name: "Earth",
      look: "earth",
      size: 1,
      distance: 1,
      stretch: 0.0167,
      facing: 102.95,
      start: 100.46,
      moons: 1,
    }),
    planet({
      name: "Mars",
      look: "mars",
      size: 0.532,
      distance: 1.5237,
      stretch: 0.0934,
      tilt: 1.9,
      facing: 336.04,
      start: 355.45,
      moons: 2,
    }),
    planet({
      name: "Jupiter",
      look: "jupiter",
      size: 11.21,
      distance: 5.2026,
      stretch: 0.0484,
      tilt: 1.3,
      facing: 14.75,
      start: 34.4,
      moons: 4,
    }),
    planet({
      name: "Saturn",
      look: "saturn",
      size: 9.45,
      distance: 9.5549,
      stretch: 0.0542,
      tilt: 2.5,
      facing: 92.43,
      start: 49.94,
      hasRings: true,
      moons: 3,
    }),
    planet({
      name: "Uranus",
      look: "uranus",
      size: 4.01,
      distance: 19.2184,
      stretch: 0.0472,
      tilt: 0.8,
      facing: 170.96,
      start: 313.23,
      moons: 2,
    }),
    planet({
      name: "Neptune",
      look: "neptune",
      size: 3.88,
      distance: 30.1104,
      stretch: 0.0086,
      tilt: 1.8,
      facing: 44.97,
      start: 304.88,
      moons: 1,
    }),
  ],
};

/** Real worlds, but their looks and where they started are made up. */
const TRAPPIST: System = {
  name: "TRAPPIST-1",
  star: "dwarf",
  mass: 0.0898,
  light: 0.00055,
  spread: 0.03,
  hasBelt: false,
  planets: [
    { name: "b", look: "lava", size: 1.12, distance: 0.01154, seed: 3 },
    { name: "c", look: "venus", size: 1.1, distance: 0.0158 },
    { name: "d", look: "dune", size: 0.79, distance: 0.02227, seed: 5 },
    { name: "e", look: "ocean", size: 0.92, distance: 0.02925, seed: 8 },
    { name: "f", look: "ocean", size: 1.05, distance: 0.03849, seed: 21 },
    { name: "g", look: "ice", size: 1.13, distance: 0.04683, seed: 4 },
    { name: "h", look: "ice", size: 0.76, distance: 0.06189, seed: 9 },
  ].map((options, index) =>
    planet({
      ...options,
      look: options.look as LookName,
      name: `TRAPPIST-1 ${options.name}`,
      start: (index * 137) % 360,
    }),
  ),
};

const ABYSS: System = {
  name: "Abyss",
  star: "hole",
  mass: STARS.hole.mass,
  light: 0,
  spread: 1,
  hasBelt: false,
  planets: [
    { name: "Miru", look: "ocean", size: 1.3, distance: 0.75, seed: 12 },
    { name: "Char", look: "lava", size: 1.6, distance: 1.7, seed: 7 },
    { name: "Hush", look: "ice", size: 2.4, distance: 4.2, seed: 2 },
    { name: "Vast", look: "gas", size: 9, distance: 11, seed: 6 },
    { name: "Last", look: "moon", size: 0.6, distance: 27, hue: -170 },
  ].map((options, index) =>
    planet({
      ...options,
      look: options.look as LookName,
      start: (index * 222.5) % 360,
      tilt: index * 3,
      hasRings: options.name === "Vast",
      moons: index === 2 ? 2 : 0,
    }),
  ),
};

/** Six orbits that loop through each other like petals. */
const TANGLE: System = {
  name: "Tangle",
  star: "blue",
  mass: STARS.blue.mass,
  light: STARS.blue.light,
  spread: 1,
  hasBelt: false,
  planets: ["Ada", "Bix", "Cleo", "Dov", "Esme", "Finn"].map((name, index) =>
    planet({
      name,
      look: "gas",
      seed: index + 1,
      hue: index * 60 - 120,
      size: 3,
      distance: 7,
      stretch: 0.62,
      tilt: 24,
      facing: index * 60,
      start: (index * 120) % 360,
    }),
  ),
};

export const PRESETS: { about: string; system: System }[] = [
  { about: "The real one, as it is today", system: SOLAR_SYSTEM },
  { about: "Seven real worlds around a tiny star", system: TRAPPIST },
  { about: "Six long orbits that never touch", system: TANGLE },
  { about: "Life around a black hole", system: ABYSS },
  {
    about: "A star, and room for your own worlds",
    system: { ...SOLAR_SYSTEM, name: "Blank", hasBelt: false, planets: [] },
  },
];

const pick = <T>(items: readonly T[]) =>
  items[Math.floor(Math.random() * items.length)];
const between = (min: number, max: number) => min + Math.random() * (max - min);

const STARTS = "Ar Bel Cor Dra El Fen Ish Kal Lu Mor Nys Or Sel Tav Ul Vey Zan";
const ENDS = "a ara eon ia ion is ith on ora os une ys";

const inventName = () => pick(STARTS.split(" ")) + pick(ENDS.split(" "));

const INVENTED = LOOK_NAMES.filter(isInvented);

export const inventSeed = () => Math.floor(between(1, 10_000));

/** A new world in a free orbit. */
export function inventPlanet(system: System): Planet {
  const look = pick(INVENTED);
  const size = look === "gas" ? between(3, 10) : between(0.6, 2.2);
  return planet({
    id: Math.random().toString(36).slice(2),
    name: inventName(),
    look,
    size,
    seed: inventSeed(),
    hue: pick([0, 0, 40, 140, -140, -60]),
    distance: findRoom(system),
    start: between(0, 360),
    hasRings: size > 3 && Math.random() < 0.5,
    moons: Math.floor(between(0, 3)),
  });
}

export function inventSystem(): System {
  const star = pick(["sun", "sun", "blue", "hole"] satisfies StarName[]);
  const { mass, light } = STARS[star];
  const system: System = {
    name: inventName(),
    star,
    mass,
    light,
    spread: 1,
    hasBelt: Math.random() < 0.4,
    planets: [],
  };
  const count = Math.round(between(4, 8));
  let distance = between(0.4, 0.8);
  for (let i = 0; i < count; i++) {
    if (distance > LIMITS.distance.max) break;
    system.planets.push({
      ...inventPlanet(system),
      distance,
      stretch: Math.random() ** 3 * 0.4,
      tilt: Math.random() ** 2 * 20,
      facing: between(0, 360),
    });
    distance *= between(1.4, 2.2);
  }
  return system;
}

/** Shown for as long as a planet keeps its name. */
export const FACTS: Record<string, string> = {
  Mercury: "A single day here, from one sunrise to the next, takes two years.",
  Venus: "It spins backward, under air hot enough to melt lead.",
  Earth: "The only place we know of where anyone lives.",
  Mars: "Its tallest volcano is about two and a half times as high as Everest.",
  Jupiter: "Heavier than all the other planets put together.",
  Saturn:
    "Its rings are wider than twenty Earths, and about as thin as a house.",
  Uranus: "It got knocked over long ago, and still rolls around on its side.",
  Neptune: "It has only finished one trip around since it was found in 1846.",
};
