import { describe, expect, it } from "vitest";

import {
  createLayer,
  getStrikes,
  RHYTHMS,
} from "../../src/app/polyrhythm-visualizer/lib/rhythms";
import {
  LAYOUTS,
  onShape,
  VIEWS,
} from "../../src/app/polyrhythm-visualizer/lib/views";
import { seedRandom } from "./seeded-random";

describe("getStrikes", () => {
  it("plays every beat once, however the time is split up", () => {
    seedRandom(1);
    const layers = RHYTHMS.map(({ count }) => createLayer(count));
    const cycles = 50;
    const strikes = [];
    let from = 0;
    while (from < cycles) {
      // Beats often fall right on the seam, where rounding could lose them.
      const step = Math.random() < 0.5 ? 1 / 12 : Math.random() * 0.1;
      const to = Math.min(cycles, from + step);
      strikes.push(...getStrikes(layers, from, to));
      from = to;
    }

    for (const { count } of layers) {
      const positions = strikes
        .filter((strike) => strike.count === count)
        .map((strike) => Math.round(strike.position * count));
      expect(positions).toEqual(
        Array.from({ length: cycles * count }, (_, index) => index),
      );
    }
  });

  it("skips silenced beats in every cycle", () => {
    const layer = { count: 4, beats: [true, false, true, true] };
    expect(getStrikes([layer], 0, 2).map(({ beat }) => beat)).toEqual([
      0, 2, 3, 0, 2, 3,
    ]);
  });
});

describe("views", () => {
  it.each(RHYTHMS)("give $count beats a corner each", ({ count }) => {
    for (let beat = 0; beat < count; beat++) {
      const { x, y } = onShape(count, beat / count);
      expect(Math.hypot(x, y)).toBeCloseTo(1);
    }
  });

  it.each(VIEWS)("%s fits every rhythm on the stage", (view) => {
    // As narrow as on a phone.
    const stage = { halfWidth: 1.08, position: 3.3, turn: 1, tilt: 0.3 };
    for (const total of [1, 2, 12]) {
      for (let index = 0; index < total; index++) {
        const track = { count: 12 - index, index, total };
        for (let time = 0; time < 1; time += 0.01) {
          const { x, y } = LAYOUTS[view](track, time, stage);
          expect(Math.abs(x)).toBeLessThan(stage.halfWidth);
          expect(Math.abs(y)).toBeLessThan(1.1);
        }
      }
    }
  });
});
