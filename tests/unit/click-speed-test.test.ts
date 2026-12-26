import { describe, expect, it } from "vitest";

import {
  getClimb,
  getTier,
  MODES,
  TARGETS,
  TIERS,
} from "../../src/app/click-speed-test/lib/modes";
import {
  getEnd,
  getPace,
  getRing,
} from "../../src/app/click-speed-test/lib/run";

/** Clicks at a steady speed until the ring is empty. */
function survive(cps: number) {
  const clicks: number[] = [];
  let seconds = 0;
  while (getRing("survival", clicks, seconds) > 0) {
    clicks.push(seconds);
    seconds += 1 / cps;
  }
  return clicks;
}

describe("getRing", () => {
  it("counts down the seconds of a timed run, however fast you click", () => {
    expect(getRing(10, [], 0)).toBe(1);
    expect(getRing(10, [0, 1, 2], 2.5)).toBe(0.75);
    expect(getRing(10, [], 10.1)).toBe(0);
  });

  it("empties within seconds in survival without clicks", () => {
    expect(getRing("survival", [0], 1)).toBeGreaterThan(0.5);
    expect(getRing("survival", [0], 3)).toBe(0);
  });

  it("never comes back once it's empty", () => {
    expect(getRing("survival", [0, 5, 5.1, 5.2], 5.2)).toBe(0);
  });

  it("lets faster clicking last longer, but never for good", () => {
    const [slow, average, fast] = [4, 7, 12].map(survive);
    expect(average.at(-1)!).toBeGreaterThan(slow.at(-1)! + 5);
    expect(fast.at(-1)!).toBeGreaterThan(average.at(-1)! + 5);
    expect(fast.at(-1)!).toBeLessThan(60);
  });

  it("is worth about as much in survival as in a timed run", () => {
    for (let cps = 3; cps <= 14; cps++) {
      const tiers = [
        getClimb(10, 10 * cps),
        getClimb("survival", survive(cps).length),
      ].map(Math.floor);
      expect(Math.abs(tiers[0] - tiers[1])).toBeLessThanOrEqual(1);
    }
  });
});

describe("getEnd", () => {
  it("is the moment the ring runs empty", () => {
    expect(getEnd(5, [0, 1])).toBe(5);
    const times = [0, 0.3, 0.9, 1.4];
    const end = getEnd("survival", times);
    expect(getRing("survival", times, end - 0.01)).toBeGreaterThan(0);
    expect(getRing("survival", times, end)).toBeCloseTo(0);
    expect(end).toBeLessThan(5);
  });
});

describe("getPace", () => {
  it("sorts clicks into seconds, and keeps one on the last moment", () => {
    expect(getPace([0, 0.4, 1.2, 4.9, 5], 5)).toEqual([2, 1, 0, 0, 2]);
  });
});

describe("milestones", () => {
  it.each(MODES)("have a rising target for every tier in %s", (mode) => {
    const targets = TARGETS[mode];
    expect(targets).toHaveLength(TIERS.length);
    expect(targets.toSorted((a, b) => a - b)).toEqual(targets);
  });

  it("climb smoothly from one tier to the next", () => {
    expect(getClimb(10, 0)).toBe(0);
    expect(getClimb(10, 15)).toBe(0.5);
    expect(getClimb(10, 60)).toBe(2.5);
    expect(getClimb(10, 500)).toBe(TIERS.length);
    expect(getTier(10, 29)).toBeUndefined();
    expect(getTier(10, 50)?.name).toBe("Silver Clicker");
  });
});
