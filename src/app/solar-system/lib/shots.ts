import { STARS } from "./stars";
import { toRadius, toReach, type System } from "./system";

export const STAR_ID = "star";

/** What the camera looks at. */
export type View = {
  /** A planet, the star, or null for the whole system. */
  id: string | null;
  /** Shows all of a planet's orbit instead of the planet. */
  isOrbit: boolean;
  /** Goes up whenever a different system opens. */
  visit: number;
};

/** Where the camera goes: radians around and above, and how far away. */
export type Shot = { turn: number; tilt: number; distance: number };

const SMALLEST_SYSTEM = 24;

/** The best place to see something from. */
export function getShot(
  { id, isOrbit }: View,
  { star, planets, spread }: System,
  /** How far away something has to be to fill the screen, from its radius. */
  fit: (radius: number) => number,
  isPortrait: boolean,
): Shot {
  if (id === STAR_ID) {
    const { size } = STARS[star];
    return star === "hole"
      ? { turn: 0.6, tilt: 0.16, distance: fit(size * 9) }
      : { turn: 0.6, tilt: 0.3, distance: fit(size * 2.6) };
  }
  const planet = planets.find((item) => item.id === id);
  if (planet && !isOrbit) {
    const size = toRadius(planet.size) * (planet.hasRings ? 1.7 : 1);
    return {
      // Mostly from the bright side, with some night along the edge.
      turn: 1.05 - Math.PI / 2,
      tilt: planet.hasRings ? 0.32 : 0.16,
      distance: fit(size) * (isPortrait ? 1.5 : 2.3),
    };
  }

  const reach = Math.max(
    SMALLEST_SYSTEM,
    ...(planet ? [planet] : planets).map(({ distance, stretch }) =>
      toReach(distance * (1 + stretch), spread),
    ),
  );
  if (planet) return { turn: 0.4, tilt: 0.95, distance: fit(reach) * 1.35 };
  // On a phone, the outer planets go past the edges. It would be tiny if not.
  return isPortrait
    ? { turn: 0.35, tilt: 0.7, distance: fit(reach) * 0.68 }
    : { turn: 0.35, tilt: 0.42, distance: fit(reach) * 0.78 };
}
