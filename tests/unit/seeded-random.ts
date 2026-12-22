import { vi } from "vitest";

/** Makes Math.random repeatable, so a failing random case fails every run. */
export function seedRandom(seed: number) {
  let state = seed;
  vi.spyOn(Math, "random").mockImplementation(() => {
    // mulberry32
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  });
}
