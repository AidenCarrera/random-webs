import { describe, expect, it } from "vitest";

import {
  PALETTES,
  RANGES,
  shuffleSettings,
} from "../../src/app/hypno-spiral/lib/settings";

describe("PALETTES", () => {
  it("fit the six colors the shader has room for", () => {
    for (const colors of Object.values(PALETTES)) {
      expect(colors.length).toBeLessThanOrEqual(6);
      for (const color of colors) expect(color).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

describe("shuffleSettings", () => {
  it("always lands on something the sliders can show", () => {
    for (let i = 0; i < 200; i++) {
      const settings = shuffleSettings();
      for (const name of ["rings", "arms", "spin"] as const) {
        expect(Number.isInteger(settings[name])).toBe(true);
        expect(settings[name]).toBeGreaterThanOrEqual(RANGES[name].min);
        expect(settings[name]).toBeLessThanOrEqual(RANGES[name].max);
      }
      expect(settings.spin).not.toBe(0);
    }
  });
});
