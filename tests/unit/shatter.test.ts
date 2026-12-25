import { Ray, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { Cubes, FLOOR, RING_RADIUS } from "../../src/app/shatter/lib/cubes";
import { SHAPES } from "../../src/app/shatter/lib/shapes";

const COUNT = 216;
const RADIUS = 0.07;
const FRAME = 1 / 60;

function createCubes() {
  const cubes = new Cubes(COUNT, RADIUS, true);
  cubes.arrange({
    shape: SHAPES[0],
    colors: SHAPES[0].colors,
    isDropped: false,
  });
  return cubes;
}

const run = (cubes: Cubes, seconds: number) => {
  for (let time = 0; time < seconds; time += FRAME) cubes.step(FRAME);
};

const getStray = (cubes: Cubes) =>
  Math.max(
    ...cubes.items.map(({ position, home }) => position.distanceTo(home)),
  );

describe.each(SHAPES)("$name", ({ place }) => {
  it("fits the stage at any time and with any number of cubes", () => {
    const position = new Vector3();
    for (const count of [125, 1728, 2744]) {
      for (const time of [0, 7.3]) {
        for (let index = 0; index < count; index++) {
          place(index, count, time, position);
          expect(position.length()).toBeLessThan(5.2);
          expect(position.y).toBeGreaterThan(FLOOR);
        }
      }
    }
  });
});

describe("Cubes", () => {
  it("find their way home, again after a blast", () => {
    const cubes = createCubes();
    run(cubes, 5);
    expect(getStray(cubes)).toBeLessThan(0.05);

    cubes.blast(new Vector3(0, 2, 0), 2);
    run(cubes, 0.3);
    expect(getStray(cubes)).toBeGreaterThan(1);
    run(cubes, 5);
    expect(getStray(cubes)).toBeLessThan(0.05);
  });

  it("pile up inside the ring without sinking into the floor", () => {
    const cubes = createCubes();
    run(cubes, 4);
    cubes.arrange({
      shape: SHAPES[0],
      colors: SHAPES[0].colors,
      isDropped: true,
    });
    run(cubes, 6);

    expect(cubes.landings).toBeGreaterThan(0);
    for (const { position } of cubes.items) {
      expect(position.y).toBeGreaterThanOrEqual(FLOOR + RADIUS - 0.03);
      expect(Math.hypot(position.x, position.z)).toBeLessThan(
        RING_RADIUS + RADIUS,
      );
    }
  });

  it("move out of the pointer's way", () => {
    const cubes = createCubes();
    run(cubes, 5);
    const ray = new Ray(new Vector3(0, 0, 10), new Vector3(0, 0, -1));
    expect(cubes.sweep(ray, 5)).toBeGreaterThan(0);

    const miss = new Ray(new Vector3(9, 0, 10), new Vector3(0, 0, -1));
    expect(cubes.sweep(miss, 5)).toBe(0);
  });
});
