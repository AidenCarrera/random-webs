import { describe, expect, it } from "vitest";

import {
  describePhases,
  getPhases,
} from "../../src/app/mindful-breathe/lib/patterns";

describe("getPhases", () => {
  it("follows the known patterns, leaving out empty holds", () => {
    expect(describePhases(getPhases("box", 3))).toBe(
      "in 4s, hold 4s, out 4s, hold 4s",
    );
    expect(describePhases(getPhases("relax", 3))).toBe(
      "in 4s, hold 7s, out 8s",
    );
    expect(describePhases(getPhases("even", 3))).toBe("in 3s, out 3s");
  });

  it("keeps the orb large while holding a full breath", () => {
    const fullness = getPhases("box", 3).map(({ isFull }) => isFull);
    expect(fullness).toEqual([true, true, false, false]);
  });
});
