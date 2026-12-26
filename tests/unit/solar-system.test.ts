import { existsSync } from "node:fs";

import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import {
  decodeSystem,
  encodeSystem,
} from "../../src/app/solar-system/lib/link";
import { LOOKS } from "../../src/app/solar-system/lib/looks";
import {
  getSpot,
  getYear,
  moveTo,
  reshape,
  toDays,
} from "../../src/app/solar-system/lib/orbit";
import {
  inventPlanet,
  inventSystem,
  PRESETS,
} from "../../src/app/solar-system/lib/presets";
import {
  findRoom,
  fromReach,
  LIMITS,
  MAX_PLANETS,
  toReach,
  type System,
} from "../../src/app/solar-system/lib/system";
import { getPlane } from "../../src/app/solar-system/lib/world";

const SOLAR = PRESETS[0].system;
const [, , earth, mars] = SOLAR.planets;

const encode = (data: unknown) => btoa(JSON.stringify(data));

/** The angle from one direction to another, in radians, the short way. */
const getGap = (a: number, b: number) =>
  Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

describe("orbits", () => {
  it("takes as long as the real planets do", () => {
    expect(getYear(mars.distance, 1)).toBeCloseTo(687, 0);
    expect(getYear(1, 4)).toBeCloseTo(365.256 / 2);
  });

  it("puts Earth where it really is", () => {
    // At the March equinox, the Sun is at 0° seen from Earth.
    const equinox = toDays(new Date("2026-03-20T14:46Z"));
    expect(getGap(getSpot(earth, 1, equinox).angle, Math.PI)).toBeLessThan(
      0.01,
    );
    // Closest to the Sun in early January.
    const perihelion = toDays(new Date("2026-01-03T17:16Z"));
    expect(getSpot(earth, 1, perihelion).distance).toBeCloseTo(0.9833, 3);
  });

  it("comes back to the same spot after a year, even when stretched", () => {
    const planet = { ...mars, stretch: 0.8 };
    const before = getSpot(planet, 1, 123);
    const after = getSpot(planet, 1, 123 + getYear(planet.distance, 1));
    expect(getGap(before.angle, after.angle)).toBeLessThan(1e-6);
    expect(after.distance).toBeCloseTo(before.distance);
  });

  it("moves a planet to exactly where it was dropped", () => {
    const planet = { ...mars, stretch: 0.5 };
    const spot = { angle: 2, distance: 3 };
    const moved = { ...planet, ...moveTo(planet, spot, SOLAR, 9000) };
    const result = getSpot(moved, 1, 9000);
    expect(getGap(result.angle, spot.angle)).toBeLessThan(1e-6);
    expect(result.distance).toBeCloseTo(spot.distance);
  });

  it("keeps a dropped planet within reach", () => {
    const planet = { ...mars, stretch: 0.8, facing: 0 };
    const spot = { angle: 0, distance: 50 };
    const { distance } = moveTo(planet, spot, SOLAR, 0);
    expect(distance).toBe(LIMITS.distance.max);
  });

  it("keeps a planet in the same direction while its orbit changes", () => {
    const next = reshape(mars, { distance: 9, stretch: 0.4 }, 1, 9000);
    const before = getSpot(mars, 1, 9000).angle;
    expect(getGap(getSpot(next, 1, 9000).angle, before)).toBeLessThan(1e-6);
  });
});

describe("tilted orbits", () => {
  it("reads back the angle of a point on the orbit", () => {
    const planet = { ...mars, tilt: 60, facing: 200 };
    const { normal, toAngle } = getPlane(planet);
    // The orbit crosses the flat plane where the planet is closest.
    const ahead = new Vector3(1, 0, 0).applyAxisAngle(
      new Vector3(0, 1, 0),
      (200 * Math.PI) / 180,
    );
    expect(normal.length()).toBeCloseTo(1);
    expect(normal.angleTo(new Vector3(0, 1, 0))).toBeCloseTo(Math.PI / 3);
    expect(getGap(toAngle(ahead), (200 * Math.PI) / 180)).toBeLessThan(1e-6);
    // A quarter turn later it's at its highest.
    const highest = ahead.applyAxisAngle(normal, Math.PI / 2);
    expect(highest.y).toBeCloseTo(Math.sin(Math.PI / 3));
    expect(getGap(toAngle(highest), (290 * Math.PI) / 180)).toBeLessThan(1e-6);
  });
});

describe("systems", () => {
  it("keeps planets in place when the star changes", () => {
    const next = reshape(mars, {}, 1, 9000, 8);
    const before = getSpot(mars, 1, 9000).angle;
    expect(getGap(getSpot(next, 8, 9000).angle, before)).toBeLessThan(1e-6);
  });

  it("only has colors that the slider can show", () => {
    for (const { system } of PRESETS)
      for (const { hue } of system.planets)
        expect(Math.abs(hue)).toBeLessThanOrEqual(180);
  });

  it("squeezes distances and gets them back", () => {
    expect(fromReach(toReach(5.2, 0.03), 0.03)).toBeCloseTo(5.2);
  });

  it("finds room for new planets until there are too many", () => {
    let system: System = { ...SOLAR, planets: [] };
    while (system.planets.length < MAX_PLANETS) {
      const distance = findRoom(system);
      expect(distance).toBeGreaterThanOrEqual(LIMITS.distance.min);
      expect(distance).toBeLessThanOrEqual(LIMITS.distance.max);
      expect(system.planets.map((item) => item.distance)).not.toContain(
        distance,
      );
      system = {
        ...system,
        planets: [...system.planets, inventPlanet(system)],
      };
    }
  });

  it("has a map for every real look", () => {
    for (const { image } of Object.values(LOOKS)) {
      if (!image) continue;
      expect(existsSync(`public/solar-system/${image}.webp`)).toBe(true);
    }
  });
});

describe("links", () => {
  it("brings back every preset and invented system", () => {
    const systems = PRESETS.map(({ system }) => system);
    systems.push(inventSystem(), { ...SOLAR, name: "Ångström 🪐" });
    for (const system of systems) {
      const text = encodeSystem(system);
      expect(text).toMatch(/^[\w-]+$/);
      const opened = decodeSystem(text)!;
      expect(opened.name).toBe(system.name);
      expect(opened.planets).toHaveLength(system.planets.length);
      // Encoding rounds, so only the second time around has to be exact.
      expect(encodeSystem(opened)).toBe(text);
    }
  });

  it("keeps wild numbers within limits", () => {
    const planet = ["X", "mars", 0, 1, 9e9, -5, 7, 900, 0, 0, 1, 99];
    const planets = Array.from({ length: 99 }, () => planet);
    const system = decodeSystem(encode(["Wild", "sun", 1, 1, 1, 0, planets]))!;
    expect(system.planets).toHaveLength(MAX_PLANETS);
    expect(system.planets[0]).toMatchObject({
      size: LIMITS.size.max,
      distance: LIMITS.distance.min,
      stretch: LIMITS.stretch.max,
      tilt: LIMITS.tilt.max,
      moons: LIMITS.moons.max,
    });
  });

  it.each([
    ["nothing", ""],
    ["nonsense", "not a link!"],
    ["the wrong shape", encode({ name: "X" })],
    ["an unknown star", encode(["X", "toString", 1, 1, 1, 0, []])],
    ["a missing number", encode(["X", "sun", null, 1, 1, 0, []])],
    ["a broken planet", encode(["X", "sun", 1, 1, 1, 0, [["X", "mars"]]])],
  ])("rejects %s", (_, text) => {
    expect(decodeSystem(text)).toBeNull();
  });
});
