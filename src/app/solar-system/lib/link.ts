import { LOOKS, type LookName } from "./looks";
import { STARS, type StarName } from "./stars";
import { LIMITS, MAX_PLANETS, type Planet, type System } from "./system";

const MAX_NAME = 24;

const round = (value: number) => Number(value.toPrecision(5));

/** Packs a system into text that's safe to put in a link. */
export function encodeSystem(system: System) {
  const { name, star, mass, light, spread, hasBelt } = system;
  const planets = system.planets.map((planet) => [
    planet.name,
    planet.look,
    round(planet.hue),
    planet.seed,
    round(planet.size),
    round(planet.distance),
    round(planet.stretch),
    round(planet.tilt),
    round(planet.facing),
    round(planet.start),
    Number(planet.hasRings),
    planet.moons,
  ]);
  const data = [name, star, mass, light, spread, Number(hasBelt), planets];
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

function toNumber(value: unknown, min: number, max: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error();
  return Math.min(max, Math.max(min, value));
}

function toName(value: unknown) {
  if (typeof value !== "string") throw new Error();
  return value.slice(0, MAX_NAME);
}

function toKey<T extends object>(value: unknown, options: T) {
  if (typeof value !== "string" || !Object.hasOwn(options, value))
    throw new Error();
  return value as keyof T;
}

/** Unpacks a link, which anyone could have written, or returns null. */
export function decodeSystem(text: string): System | null {
  try {
    const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const data = JSON.parse(new TextDecoder().decode(bytes));
    const [name, star, mass, light, spreadValue, hasBelt, planets] = data;
    const spread = toNumber(spreadValue, 0.01, 10);
    return {
      name: toName(name),
      star: toKey(star, STARS) as StarName,
      mass: toNumber(mass, 0.01, 100),
      light: toNumber(light, 0, 1000),
      spread,
      hasBelt: Boolean(hasBelt),
      planets: planets
        .slice(0, MAX_PLANETS)
        .map((planet: unknown[], index: number): Planet => {
          const { size, distance, stretch, tilt, moons } = LIMITS;
          return {
            id: `planet-${index}`,
            name: toName(planet[0]),
            look: toKey(planet[1], LOOKS) as LookName,
            hue: toNumber(planet[2], -180, 180),
            seed: toNumber(planet[3], 0, 10_000),
            size: toNumber(planet[4], size.min, size.max),
            distance: toNumber(
              planet[5],
              distance.min * spread,
              distance.max * spread,
            ),
            stretch: toNumber(planet[6], stretch.min, stretch.max),
            tilt: toNumber(planet[7], tilt.min, tilt.max),
            facing: toNumber(planet[8], 0, 360),
            start: toNumber(planet[9], 0, 360),
            hasRings: Boolean(planet[10]),
            moons: Math.round(toNumber(planet[11], moons.min, moons.max)),
          };
        }),
    };
  } catch {
    return null;
  }
}
