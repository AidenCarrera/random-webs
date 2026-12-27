import { describe, expect, it } from "vitest";

import { getLuminance } from "../../src/app/lava-lamp/lib/colors";
import { createRandomLamp } from "../../src/app/lava-lamp/lib/settings";
import {
  getGlassSpan,
  getHeight,
  getRadius,
  SHAPES,
} from "../../src/app/lava-lamp/lib/shapes";
import { Wax, type Surroundings } from "../../src/app/lava-lamp/lib/wax";
import { seedRandom } from "./seeded-random";

const createLamp = (change: Partial<Surroundings> = {}) => {
  seedRandom(1);
  const surroundings = {
    shape: SHAPES[0],
    heat: 0.9,
    tilt: 0,
    pull: null,
    ...change,
  };
  return { wax: new Wax(), surroundings };
};

describe.each(SHAPES)("$name", (shape) => {
  it("has no gaps between its parts", () => {
    const { bottom, top } = getGlassSpan(shape);
    for (const joint of [bottom, top]) {
      const step =
        getRadius(shape, joint - 1e-6) - getRadius(shape, joint + 1e-6);
      expect(Math.abs(step)).toBeLessThan(0.01);
    }
    for (let y = 0; y <= getHeight(shape); y += 0.01) {
      expect(getRadius(shape, y)).toBeGreaterThan(0);
    }
  });

  it("keeps the wax behind the glass, even when it's thrown about", () => {
    const { wax, surroundings } = createLamp({ shape });
    const { bottom, top } = getGlassSpan(shape);
    for (let second = 0; second < 60; second++) {
      const tilt = Math.sin(second) * 0.5;
      const pull = second % 9 < 3 ? { x: 1, y: 2 } : null;
      wax.step(1, { ...surroundings, tilt, pull });
      for (const { x, y, z, radius } of wax.blobs) {
        expect(y).toBeGreaterThan(bottom);
        expect(y).toBeLessThan(top);
        const reach = Math.max(0.001, getRadius(shape, y) - radius);
        expect(Math.hypot(x, z)).toBeLessThanOrEqual(reach + 1e-9);
      }
    }
  });
});

describe("Wax", () => {
  it("keeps circulating while the lamp is on", () => {
    const { wax, surroundings } = createLamp();
    wax.step(60, surroundings);
    const middle = 0.63;
    let sides = wax.blobs.map(({ y }) => y > middle);
    let crossings = 0;
    for (let second = 0; second < 120; second++) {
      wax.step(1, surroundings);
      const next = wax.blobs.map(({ y }) => y > middle);
      crossings += next.filter((side, index) => side !== sides[index]).length;
      sides = next;
    }
    expect(crossings).toBeGreaterThan(15);
  });

  it("sinks and rests once the lamp is off", () => {
    const { wax, surroundings } = createLamp({ heat: 0 });
    wax.step(180, surroundings);
    for (const { y, vy } of wax.blobs) {
      expect(y).toBeLessThan(0.6);
      expect(Math.abs(vy)).toBeLessThan(0.005);
    }
  });
});

it("randomizes into lamps whose wax stands out", () => {
  seedRandom(1);
  for (let roll = 0; roll < 500; roll++) {
    const { wax, liquid, heat } = createRandomLamp();
    for (const color of [wax, liquid]) expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(getLuminance(wax)).toBeGreaterThan(getLuminance(liquid) * 4);
    expect(heat).toBeGreaterThanOrEqual(25);
    expect(heat).toBeLessThanOrEqual(100);
  }
});
