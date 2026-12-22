import { describe, expect, test } from "vitest";

import { MAX_FRAME_CELLS } from "../../src/app/algo-race/config";
import { ALGORITHMS } from "../../src/app/algo-race/lib/algorithms";
import {
  captureFrames,
  frameAt,
  frameBudgetFor,
} from "../../src/app/algo-race/lib/frames";
import { generateRandomData } from "../../src/app/algo-race/utils/dataset";
import { seedRandom } from "./seeded-random";

const ascending = (values: number[]) => [...values].sort((a, b) => a - b);

describe.each(ALGORITHMS)("$name", ({ run }) => {
  test.each([
    { name: "nothing", input: [] },
    { name: "one value", input: [7] },
    { name: "sorted values", input: [1, 2, 3, 4, 5, 6] },
    { name: "reversed values", input: [6, 5, 4, 3, 2, 1] },
    { name: "duplicates", input: [5, 100, 5, 20, 100, 5, 20] },
    { name: "equal values", input: [9, 9, 9, 9] },
  ])("sorts $name without touching the input", ({ input }) => {
    const original = [...input];
    expect(run(input)).toEqual(ascending(input));
    expect(input).toEqual(original);
  });

  test("sorts random data of every small size", () => {
    seedRandom(3);
    for (let size = 2; size <= 40; size += 1) {
      const data = generateRandomData(size);
      expect(run(data)).toEqual(ascending(data));
    }
  });

  test.each([2, 10, 100_000])(
    "replays from unsorted to sorted within %i frames",
    (budget) => {
      seedRandom(4);
      const data = generateRandomData(30);
      const strip = captureFrames(run, data, budget);

      expect([...frameAt(strip, 0)]).toEqual(data);
      expect([...frameAt(strip, strip.count - 1)]).toEqual(ascending(data));
      // The first and last frames come on top of the budget.
      expect(strip.count).toBeLessThanOrEqual(budget + 2);
      expect(strip.count * strip.size).toBeLessThanOrEqual(strip.cells.length);
    },
  );
});

test("the frame budget caps memory for large inputs", () => {
  const size = 100_000;
  expect(frameBudgetFor(20_000, size) * size).toBeLessThanOrEqual(
    MAX_FRAME_CELLS,
  );
  expect(frameBudgetFor(0, 10)).toBe(2);
});
