import { describe, expect, it } from "vitest";

import {
  BEACONS,
  cast,
  EXIT,
  isBlocked,
  START,
} from "../../src/app/blackout/lib/museum";
import {
  ball,
  block,
  bone,
  getDistance,
  hitSolid,
  place,
  type Vec3,
} from "../../src/app/blackout/lib/solids";
import { Stalker } from "../../src/app/blackout/lib/stalker";
import { BEACON_REACH } from "../../src/app/blackout/lib/survey";

const EAST: Vec3 = [1, 0, 0];

describe("solids", () => {
  it("are hit on the side that faces the ray", () => {
    const pole = bone([5, 0, 0], [5, 0, 3], 0.5);
    for (const solid of [ball([5, 0, 1], 0.5), pole]) {
      const hit = hitSolid(solid, [0, 0, 1], EAST)!;
      expect(hit.distance).toBeCloseTo(4.5);
      expect(hit.normal[0]).toBeCloseTo(-1);
    }
    expect(hitSolid(block([5, 0, 1], [2, 1, 1]), [0, 0, 1], EAST)).toEqual({
      distance: 4,
      normal: [1, 0, 0],
    });
  });

  it("are missed from the side, from behind, and past their ends", () => {
    const pole = bone([5, 0, 0], [5, 0, 3], 0.5);
    expect(hitSolid(pole, [0, 0.6, 1], EAST)).toBeNull();
    expect(hitSolid(pole, [9, 0, 1], EAST)).toBeNull();
    expect(hitSolid(pole, [0, 0, 3.6], EAST)).toBeNull();
  });

  it("keep their shape when they're turned and moved", () => {
    const wall = place(block([0, 0, 1], [4, 0.2, 2]), [5, 0, 0], Math.PI / 2);
    expect(hitSolid(wall, [0, 1.9, 1], EAST)!.distance).toBeCloseTo(4.9);
    expect(hitSolid(wall, [0, 2.1, 1], EAST)).toBeNull();
    expect(getDistance(wall, [3, 0, 1])).toBeCloseTo(1.9);
    expect(getDistance(wall, [5, 0, 1])).toBe(0);
  });
});

describe("the museum", () => {
  it("is closed, so every ray meets something", () => {
    for (let i = 0; i < 2000; i++) {
      const angle = i * 2.4;
      const z = 1 - (2 * (i + 0.5)) / 2000;
      const flat = Math.sqrt(1 - z * z);
      const direction: Vec3 = [
        Math.cos(angle) * flat,
        Math.sin(angle) * flat,
        z,
      ];
      const hit = cast([START.x, START.y, 1.6], direction, 80);
      expect(hit?.distance).toBeGreaterThan(0);
    }
  });

  it("can be crossed to every beacon and to the exit", () => {
    // Walks everywhere there's room, a quarter of a meter at a time.
    const spots = [{ x: START.x, y: START.y }];
    const visited = new Set<string>();
    for (const { x, y } of spots) {
      for (const [stepX, stepY] of [
        [0.25, 0],
        [-0.25, 0],
        [0, 0.25],
        [0, -0.25],
      ]) {
        const next = { x: x + stepX, y: y + stepY };
        const key = `${next.x} ${next.y}`;
        if (visited.has(key) || isBlocked(next.x, next.y)) continue;
        visited.add(key);
        spots.push(next);
      }
    }
    for (const goal of [...BEACONS, EXIT]) {
      const gaps = spots.map(({ x, y }) => Math.hypot(goal.x - x, goal.y - y));
      expect(Math.min(...gaps)).toBeLessThan(BEACON_REACH);
    }
  });

  it("shows beacons and the exit to the scanner", () => {
    const down = -Math.SQRT1_2;
    BEACONS.forEach(({ x, y, z }, index) => {
      const hit = cast([x - 0.6, y, z + 0.6], [-down, 0, down], 5);
      expect(hit?.surface).toEqual({ kind: "beacon", index });
    });
    expect(cast([EXIT.x - 2, EXIT.y, 2.27], EAST, 5)?.surface.kind).toBe(
      "exit",
    );
  });
});

describe("the thing in the dark", () => {
  const eye: Vec3 = [START.x, START.y, 1.6];
  const lookFrom = (stalker: Stalker, isAway: boolean) => {
    const angle = Math.atan2(
      stalker.position.y - START.y,
      stalker.position.x - START.x,
    );
    const sign = isAway ? -1 : 1;
    const forward: Vec3 = [Math.cos(angle) * sign, Math.sin(angle) * sign, 0];
    return { eye, forward };
  };
  /** Returns how long it takes, without ever looking or only looking. */
  const waitToBeCaught = (stalker: Stalker, isAway: boolean) => {
    for (let i = 0; i < 60 * 200; i++) {
      const event = stalker.step(1 / 60, lookFrom(stalker, isAway));
      if (event === "caught") return i / 60;
    }
    return Infinity;
  };
  const approach = (stalker: Stalker, distance: number) => {
    while (stalker.getDistance(START) > distance)
      stalker.step(1 / 60, lookFrom(stalker, true));
  };

  it("finds whoever stands still, but not right away", () => {
    for (const isAway of [true, false]) {
      const seconds = waitToBeCaught(new Stalker(START), isAway);
      expect(seconds).toBeGreaterThan(20);
      expect(seconds).toBeLessThan(120);
    }
  });

  it("stands still when it's looked at, but not for long", () => {
    const stalker = new Stalker(START);
    approach(stalker, 5);
    const before = stalker.getDistance(START);
    const watch = (seconds: number) => {
      for (let i = 0; i < seconds * 60; i++)
        stalker.step(1 / 60, lookFrom(stalker, false));
    };
    watch(1.5);
    expect(stalker.getDistance(START)).toBe(before);
    watch(2);
    expect(stalker.getDistance(START)).toBeLessThan(before);
  });

  it("is startling once, and keeps coming through the light", () => {
    const stalker = new Stalker(START);
    approach(stalker, 5);
    const shine = () => {
      const { forward } = lookFrom(stalker, false);
      for (let i = 0; i < 200; i++)
        stalker.catchLight([START.x, START.y, 1.5], forward, 20);
      return stalker.step(1 / 60, lookFrom(stalker, false));
    };
    expect(shine()).toBe("sighted");
    expect(shine()).not.toBe("sighted");
    for (let i = 0; i < 60 * 20; i++) if (shine() === "caught") return;
    expect.unreachable();
  });
});
