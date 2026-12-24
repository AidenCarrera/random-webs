import { describe, expect, it } from "vitest";

import {
  DEFAULT_SETTINGS,
  getCharacters,
  getGrid,
  getLight,
  pickCharacter,
} from "../../src/app/ascii-vision/lib/ascii";

describe("getGrid", () => {
  it("fits the picture inside the stage", () => {
    const stage = { width: 1000, height: 500 };
    expect(getGrid(stage, 4, null)).toMatchObject({ width: 1000, height: 250 });
    expect(getGrid(stage, 1, null)).toMatchObject({ width: 500, height: 500 });
  });

  it("keeps characters taller than they are wide", () => {
    const grid = getGrid({ width: 600, height: 600 }, 1, 100);
    expect(grid).toMatchObject({ columns: 100, rows: 60 });
  });
});

describe("getLight", () => {
  it("applies contrast, brightness, and invert within 0 to 1", () => {
    const settings = { ...DEFAULT_SETTINGS, contrast: 2 };
    expect(getLight(255, 255, 255, settings)).toBe(1);
    expect(getLight(0, 0, 0, settings)).toBe(0);
    expect(getLight(0, 0, 0, { ...settings, isInverted: true })).toBe(1);
    expect(getLight(0, 0, 0, { ...settings, brightness: 0.75 })).toBe(0.25);
  });
});

describe("pickCharacter", () => {
  it("uses denser characters for brighter cells", () => {
    const blocks = getCharacters({ ...DEFAULT_SETTINGS, characters: "Blocks" });
    const pick = (light: number) => pickCharacter(light, 0, blocks, false);
    expect([0, 0.3, 0.5, 0.7, 1].map(pick).join("")).toBe(" ░▒▓█");
  });

  it("spells out words, leaving dark cells blank", () => {
    const words = getCharacters({
      ...DEFAULT_SETTINGS,
      characters: "Words",
      words: "HI!",
    });
    const pick = (light: number, cell: number) =>
      pickCharacter(light, cell, words, true);
    expect([0, 1, 2, 3].map((cell) => pick(0.5, cell)).join("")).toBe("HI!H");
    expect(pick(0, 0)).toBe(" ");
  });

  it("falls back when the words are empty", () => {
    const settings = { ...DEFAULT_SETTINGS, characters: "Words" as const };
    expect(getCharacters({ ...settings, words: "  " }).length).toBeGreaterThan(
      2,
    );
  });
});
