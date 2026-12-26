import { LIMITS, type Planet, type System } from "./system";

const TURN = Math.PI * 2;
const DEGREE = Math.PI / 180;
const DAY_MS = 86_400_000;
/** Noon on the first day of 2000, which astronomers count from. */
const EPOCH = Date.UTC(2000, 0, 1, 12);

export const toDays = (date: Date) => (date.getTime() - EPOCH) / DAY_MS;
export const toDate = (days: number) => new Date(EPOCH + days * DAY_MS);

/** How long an orbit takes, in days. */
export const getYear = (distance: number, mass: number) =>
  365.256 * Math.sqrt(distance ** 3 / mass);

/** Radians around the star, and astronomical units away from it. */
export type Spot = { angle: number; distance: number };

/** How far around the ellipse a planet is, from how much time has passed. */
function toTrueAnomaly(mean: number, stretch: number) {
  // Kepler's equation can only be solved by getting closer and closer.
  let eccentric = mean + stretch * Math.sin(mean);
  for (let i = 0; i < 8; i++) {
    eccentric -=
      (eccentric - stretch * Math.sin(eccentric) - mean) /
      (1 - stretch * Math.cos(eccentric));
  }
  return (
    2 *
    Math.atan2(
      Math.sqrt(1 + stretch) * Math.sin(eccentric / 2),
      Math.sqrt(1 - stretch) * Math.cos(eccentric / 2),
    )
  );
}

function toMeanAnomaly(anomaly: number, stretch: number) {
  const eccentric =
    2 *
    Math.atan2(
      Math.sqrt(1 - stretch) * Math.sin(anomaly / 2),
      Math.sqrt(1 + stretch) * Math.cos(anomaly / 2),
    );
  return eccentric - stretch * Math.sin(eccentric);
}

/** Distance to the star at some angle, for an average distance of 1. */
const getEllipse = (anomaly: number, stretch: number) =>
  (1 - stretch ** 2) / (1 + stretch * Math.cos(anomaly));

export function getSpot(planet: Planet, mass: number, days: number): Spot {
  const { distance, stretch, facing, start } = planet;
  const turns = days / getYear(distance, mass) + (start - facing) / 360;
  const mean = (turns - Math.round(turns)) * TURN;
  const anomaly = toTrueAnomaly(mean, stretch);
  return {
    angle: anomaly + facing * DEGREE,
    distance: distance * getEllipse(anomaly, stretch),
  };
}

/** Resizes an orbit, so it runs through a spot right now. */
export function moveTo(
  planet: Planet,
  spot: Spot,
  { mass, spread }: System,
  days: number,
): Pick<Planet, "distance" | "start"> {
  const { stretch, facing } = planet;
  const anomaly = spot.angle - facing * DEGREE;
  const { min, max } = LIMITS.distance;
  const distance = Math.min(
    max * spread,
    Math.max(min * spread, spot.distance / getEllipse(anomaly, stretch)),
  );
  return { distance, start: getStart(planet, distance, anomaly, mass, days) };
}

/** Keeps a planet where it is while its orbit or its star changes. */
export function reshape(
  planet: Planet,
  change: Partial<Pick<Planet, "distance" | "stretch">>,
  mass: number,
  days: number,
  nextMass = mass,
): Planet {
  const { angle } = getSpot(planet, mass, days);
  const next = { ...planet, ...change };
  const anomaly = angle - next.facing * DEGREE;
  return {
    ...next,
    start: getStart(next, next.distance, anomaly, nextMass, days),
  };
}

function getStart(
  { stretch, facing }: Planet,
  distance: number,
  anomaly: number,
  mass: number,
  days: number,
) {
  const mean = toMeanAnomaly(anomaly, stretch) / DEGREE;
  const start = mean + facing - (days / getYear(distance, mass)) * 360;
  return ((start % 360) + 360) % 360;
}
