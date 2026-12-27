import { existsSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  ROOM_HEIGHT,
  ROOM_WIDTH,
  ROOMS,
} from "../../src/app/lofi-pixel-study/lib/rooms";

describe.each(ROOMS)("$name", ({ id, lamps, hotDrinks, cat }) => {
  it("has art for the room and the view", () => {
    for (const layer of ["room", "view"]) {
      const file = `../../public/lofi-pixel-study/rooms/${id}-${layer}.webp`;
      expect(existsSync(new URL(file, import.meta.url))).toBe(true);
    }
  });

  it("keeps everything inside the art", () => {
    for (const { x, y } of [...lamps, ...hotDrinks, cat]) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(ROOM_WIDTH);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThan(ROOM_HEIGHT);
    }
  });
});
