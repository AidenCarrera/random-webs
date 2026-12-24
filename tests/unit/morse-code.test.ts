import { describe, expect, it } from "vitest";

import { getTones } from "../../src/app/morse-code/lib/morse";

describe("getTones", () => {
  it("times marks and letters to the standard", () => {
    const times = getTones("AN").map(({ start, length }) => [start, length]);
    // A is dot, dash; N is dash, dot, starting three units later.
    expect(times).toEqual([
      [0, 1],
      [2, 3],
      [8, 3],
      [12, 1],
    ]);
  });

  it("spends 50 units on a standard word and the space after it", () => {
    const secondWord = getTones("paris paris").find(
      ({ character }) => character === 6,
    );
    expect(secondWord?.start).toBe(50);
  });

  it("skips characters without a code", () => {
    expect(getTones("%")).toEqual([]);
  });
});
