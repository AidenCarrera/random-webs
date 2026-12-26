import { describe, expect, test } from "vitest";

import { ALGORITHMS } from "../../src/app/algo-race/lib/algorithms";
import { MAX_VALUE, ORDERS, SIZES } from "../../src/app/algo-race/lib/orders";
import {
  countInversions,
  getSnapshots,
  record,
} from "../../src/app/algo-race/lib/race";
import { seedRandom } from "./seeded-random";

const ascending = (values: number[]) => [...values].sort((a, b) => a - b);

describe.each(ALGORITHMS)("$name", ({ sort }) => {
  test.each([
    { name: "nothing", input: [] },
    { name: "one value", input: [7] },
    { name: "sorted values", input: [1, 2, 3, 4, 5, 6] },
    { name: "reversed values", input: [6, 5, 4, 3, 2, 1] },
    { name: "duplicates", input: [5, 100, 5, 20, 100, 5, 20] },
    { name: "equal values", input: [9, 9, 9, 9] },
  ])("sorts $name without touching the input", ({ input }) => {
    const original = [...input];
    expect(sort(input)).toEqual(ascending(input));
    expect(input).toEqual(original);
  });

  test("sorts every starting order at every size", () => {
    seedRandom(3);
    for (const { create } of ORDERS) {
      for (const size of SIZES) {
        const data = create(size);
        expect(sort(data)).toEqual(ascending(data));
      }
    }
  });

  test.each([1, 7, 100_000])(
    "replays from start to finish within %i frames",
    (maxFrames) => {
      seedRandom(4);
      const data = ORDERS[0].create(30);
      const frames = record(sort, data, maxFrames);
      const run = { realMs: 1, replayMs: 1, frames };

      expect(frames.length / 30).toBeLessThanOrEqual(maxFrames + 1);
      expect([...getSnapshots(run, 30, 0).current]).toEqual(data);
      for (const progress of [1, 1.5]) {
        const { current } = getSnapshots(run, 30, progress);
        expect([...current]).toEqual(ascending(data));
      }
    },
  );

  test("records sorted values, which never change", () => {
    const frames = record(sort, [1, 2, 3], 10);
    expect(Array.from(frames.subarray(0, 3))).toEqual([1, 2, 3]);
  });
});

test.each(ORDERS)("$name starts out unsorted, in bytes", ({ create }) => {
  seedRandom(5);
  for (const size of SIZES) {
    const data = create(size);
    expect(data).toHaveLength(size);
    expect(countInversions(data)).toBeGreaterThan(0);
    for (const value of data) {
      expect(value).toBeGreaterThan(0);
      expect(value).toBeLessThanOrEqual(MAX_VALUE);
    }
  }
});

test("counts every pair that is the wrong way around", () => {
  expect(countInversions([1, 2, 2, 255])).toBe(0);
  expect(countInversions([255, 2, 2, 1])).toBe(5);
});
