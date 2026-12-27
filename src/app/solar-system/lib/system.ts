import type { LookName } from "./looks";
import type { StarName } from "./stars";

export type Planet = {
  id: string;
  name: string;
  look: LookName;
  /** Degrees to turn its colors by. */
  hue: number;
  /** Decides the details of an invented look. */
  seed: number;
  /** In Earth radii. */
  size: number;
  /** Average distance to the star, in astronomical units. */
  distance: number;
  /** Eccentricity: 0 is a circle, and near 1 is long and thin. */
  stretch: number;
  /** Degrees that the orbit leans. */
  tilt: number;
  /** Degrees around the star to where the orbit gets closest to it. */
  facing: number;
  /** Degrees around the star, on average, at the start of the year 2000. */
  start: number;
  hasRings: boolean;
  moons: number;
};

/** What a planet looks like, without where it is. */
export type Outfit = Pick<
  Planet,
  "look" | "hue" | "seed" | "hasRings" | "moons"
>;

export type System = {
  name: string;
  star: StarName;
  /** Both compared to the Sun. */
  mass: number;
  light: number;
  /** The distance drawn where Earth would be, for systems of any size. */
  spread: number;
  hasBelt: boolean;
  planets: Planet[];
};

export const MAX_PLANETS = 16;

/** Distances are for a spread of 1. */
export const LIMITS = {
  size: { min: 0.3, max: 20 },
  distance: { min: 0.2, max: 60 },
  stretch: { min: 0, max: 0.8 },
  tilt: { min: 0, max: 60 },
  moons: { min: 0, max: 5 },
};

/** Where water stays liquid, or null around a star that gives no light. */
export function getZone({ light }: System) {
  if (light === 0) return null;
  return { from: 0.95 * Math.sqrt(light), to: 1.67 * Math.sqrt(light) };
}

const EARTH_REACH = 21;
const REACH_POWER = 0.4;

/** Squeezes a distance, so Mercury and Neptune fit on one screen. */
export const toReach = (distance: number, spread: number) =>
  EARTH_REACH * (distance / spread) ** REACH_POWER;

export const fromReach = (reach: number, spread: number) =>
  spread * (reach / EARTH_REACH) ** (1 / REACH_POWER);

/** The radius of a planet in the scene. */
export const toRadius = (size: number) => Math.sqrt(size);

/** New orbits go outside the others, until they'd be too far away to see. */
const FARTHEST_NEW = 12;

/** A free orbit: outside the others, or in the widest gap between them. */
export function findRoom({ planets, spread }: System) {
  if (planets.length === 0) return spread;
  const taken = planets.map(({ distance }) => distance).sort((a, b) => a - b);
  const next = taken.at(-1)! * 1.6;
  if (next <= FARTHEST_NEW * spread) return next;

  const edges = [LIMITS.distance.min * spread, ...taken];
  const gaps = taken.map((distance, index) => distance / edges[index]);
  const widest = gaps.indexOf(Math.max(...gaps));
  return Math.sqrt(edges[widest] * taken[widest]);
}
