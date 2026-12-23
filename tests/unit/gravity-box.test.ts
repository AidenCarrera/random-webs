import { beforeEach, describe, expect, test, vi } from "vitest";

import { Sandbox, type Physics } from "../../src/app/gravity-box/lib/sandbox";
import {
  DEFAULT_SETTINGS,
  fitBox,
  getMaxSize,
  limitLength,
  MIN_SIDE,
  type Point,
} from "../../src/app/gravity-box/lib/settings";
import {
  SHAPE_KINDS,
  SHAPES,
  toPath,
} from "../../src/app/gravity-box/lib/shapes";
import { seedRandom } from "./seeded-random";

describe("fitBox", () => {
  const stage = { width: 1200, height: 800 };

  test("uses the default size when it fits", () => {
    expect(fitBox({}, stage)).toEqual({ width: 860, height: 640 });
  });

  test("shrinks to fit small screens", () => {
    const small = { width: 400, height: 500 };
    expect(fitBox({}, small)).toEqual(getMaxSize(small));
    expect(fitBox({ width: 5000, height: 5000 }, small)).toEqual(
      getMaxSize(small),
    );
  });

  test("never goes below the smallest side", () => {
    const smallest = { width: MIN_SIDE, height: MIN_SIDE };
    expect(fitBox({ width: -50, height: 10 }, stage)).toEqual(smallest);
    expect(fitBox({}, { width: 50, height: 50 })).toEqual(smallest);
  });
});

test("limitLength shortens only long vectors, keeping their direction", () => {
  expect(limitLength({ x: 6, y: 8 }, 5)).toEqual({ x: 3, y: 4 });
  expect(limitLength({ x: 0.3, y: -0.4 }, 5)).toEqual({ x: 0.3, y: -0.4 });
  expect(limitLength({ x: 0, y: 0 }, 5)).toEqual({ x: 0, y: 0 });
});

describe.each(SHAPE_KINDS)("%s", (kind) => {
  const { outline, parts } = SHAPES[kind];
  const cross = (a: Point, b: Point) => a.x * b.y - b.x * a.y;
  const next = (points: Point[], i: number) => points[(i + 1) % points.length];
  const getArea = (points: Point[]) =>
    Math.abs(
      points.reduce((sum, a, i) => sum + cross(a, next(points, i)) / 2, 0),
    );

  test("has an area of 1 and is centered on its mass", () => {
    expect(getArea(outline)).toBeCloseTo(1);
    for (const axis of ["x", "y"] as const) {
      const moment = outline.reduce((sum, a, i) => {
        const b = next(outline, i);
        return sum + (a[axis] + b[axis]) * cross(a, b);
      }, 0);
      expect(moment).toBeCloseTo(0);
    }
  });

  test("has convex parts that fill the outline", () => {
    const filled = parts.reduce((sum, part) => sum + getArea(part), 0);
    expect(filled).toBeCloseTo(1);

    for (const part of parts) {
      const turns = part.map((b, i) => {
        const a = part.at(i - 1)!;
        const c = next(part, i);
        return cross(
          { x: b.x - a.x, y: b.y - a.y },
          { x: c.x - b.x, y: c.y - b.y },
        );
      });
      const isConvex =
        turns.every((turn) => turn > -1e-9) ||
        turns.every((turn) => turn < 1e-9);
      expect(isConvex).toBe(true);
    }
  });

  test("draws a closed path", () => {
    const path = toPath(kind, 40);
    expect(path).toMatch(/^M[^M]+Z$/);
    expect(path).not.toMatch(/NaN|Infinity/);
  });
});

describe("Sandbox", () => {
  const BOX = { width: 600, height: 400 };
  const DOWN: Physics = { gravity: { x: 0, y: 1 }, bounce: 0, speed: 100 };
  const FLOATING: Physics = { ...DOWN, gravity: { x: 0, y: 0 } };
  const FRAME_MS = 1000 / 60;

  const run = (sandbox: Sandbox, frames: number, physics = DOWN, box = BOX) => {
    for (let i = 0; i < frames; i++) sandbox.step(FRAME_MS, box, physics);
  };

  /** Where each shape is drawn. Held shapes come last. */
  function getPositions(sandbox: Sandbox) {
    const positions: Point[] = [];
    const context = new Proxy(
      { translate: (x: number, y: number) => positions.push({ x, y }) },
      { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
    );
    sandbox.draw(context as unknown as CanvasRenderingContext2D);
    return positions;
  }

  const average = (values: number[]) =>
    values.reduce((sum, value) => sum + value, 0) / values.length;

  function expectAllInside(sandbox: Sandbox, { width, height } = BOX) {
    for (const { x, y } of getPositions(sandbox)) {
      expect(Math.abs(x)).toBeLessThan(width / 2);
      expect(Math.abs(y)).toBeLessThan(height / 2);
    }
  }

  /** A box holding a single shape. */
  function createSingle() {
    const sandbox = new Sandbox();
    run(sandbox, 1, FLOATING);
    while (getPositions(sandbox).length > 1) sandbox.removeShape();
    return sandbox;
  }

  beforeEach(() => {
    seedRandom(1);
    vi.stubGlobal("Path2D", class {});
    return () => vi.unstubAllGlobals();
  });

  test("starts with shapes inside the box", () => {
    const sandbox = new Sandbox();
    run(sandbox, 1);
    // A shape is skipped when no free spot turns up for it.
    const count = getPositions(sandbox).length;
    expect(count).toBeGreaterThan(30);
    expect(count).toBeLessThanOrEqual(40);
    expectAllInside(sandbox);
  });

  test.each([
    { name: "down", gravity: { x: 0, y: 1 } },
    { name: "up", gravity: { x: 0, y: -1 } },
    { name: "left", gravity: { x: -1, y: 0 } },
    { name: "right", gravity: { x: 1, y: 0 } },
  ])("piles shapes up when gravity points $name", ({ gravity }) => {
    const sandbox = new Sandbox();
    run(sandbox, 180, { ...DOWN, gravity });

    const positions = getPositions(sandbox);
    const x = average(positions.map((position) => position.x));
    const y = average(positions.map((position) => position.y));
    expect(x * gravity.x + y * gravity.y).toBeGreaterThan(60);
    expectAllInside(sandbox);
  });

  test("keeps thrown shapes inside", () => {
    const sandbox = new Sandbox();
    run(sandbox, 1);
    for (let i = 0; i < 5; i++) {
      sandbox.throwShapes();
      run(sandbox, 20, { ...DOWN, bounce: 100, speed: 200 });
      expectAllInside(sandbox);
    }
  });

  test("pushes shapes along when the box shrinks", () => {
    const sandbox = new Sandbox();
    run(sandbox, 60);
    const count = getPositions(sandbox).length;
    const smaller = { width: 400, height: 300 };
    run(sandbox, 120, DOWN, smaller);
    expect(getPositions(sandbox)).toHaveLength(count);
    expectAllInside(sandbox, smaller);
    expect(sandbox.wallsAt({ x: 210, y: 0 })).toEqual({ x: 1, y: 0 });
  });

  test("rests once shapes settle, and wakes for changes", () => {
    const sandbox = createSingle();
    run(sandbox, 300);
    expect(sandbox.step(FRAME_MS, BOX, DOWN)).toBe(false);

    const wider = { ...BOX, width: 700 };
    expect(sandbox.step(FRAME_MS, wider, DOWN)).toBe(true);
    run(sandbox, 300, DOWN, wider);
    expect(sandbox.step(FRAME_MS, wider, DOWN)).toBe(false);

    const sideways = { ...DOWN, gravity: { x: 1, y: 0 } };
    expect(sandbox.step(FRAME_MS, wider, sideways)).toBe(true);
  });

  test("drags a grabbed shape to the pointer until it is released", () => {
    const sandbox = createSingle();
    const [start] = getPositions(sandbox);
    expect(sandbox.isOnShape(start)).toBe(true);
    expect(sandbox.grab(1, start)).toBe(true);

    const target = { x: -150, y: -100 };
    sandbox.drag(1, target);
    run(sandbox, 60);
    const [held] = getPositions(sandbox);
    expect(Math.hypot(held.x - target.x, held.y - target.y)).toBeLessThan(5);

    // Far outside, the shape stops at the wall.
    sandbox.drag(1, { x: 5000, y: 0 });
    run(sandbox, 60);
    const [{ y }] = getPositions(sandbox);
    expect(sandbox.isOnShape({ x: BOX.width / 2 - 5, y })).toBe(true);
    expect(sandbox.isOnShape({ x: BOX.width / 2 + 2, y })).toBe(false);

    sandbox.release(1);
    run(sandbox, 120);
    expect(getPositions(sandbox)[0].y).toBeGreaterThan(100);
  });

  test("has nothing to grab in empty space", () => {
    const sandbox = createSingle();
    const [{ x, y }] = getPositions(sandbox);
    const empty = { x: x > 0 ? -200 : 200, y: y > 0 ? -150 : 150 };
    expect(sandbox.isOnShape(empty)).toBe(false);
    expect(sandbox.grab(1, empty)).toBe(false);
  });

  test("finds the walls just outside the box", () => {
    const sandbox = createSingle();
    expect(sandbox.wallsAt({ x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
    expect(sandbox.wallsAt({ x: -310, y: 0 })).toEqual({ x: -1, y: 0 });
    expect(sandbox.wallsAt({ x: 310, y: 210 })).toEqual({ x: 1, y: 1 });
    expect(sandbox.wallsAt({ x: 0, y: 300 })).toEqual({ x: 0, y: 0 });
  });

  test("adds shapes on the side that gravity pulls away from", () => {
    const sandbox = createSingle();
    sandbox.removeShape();
    expect(getPositions(sandbox)).toHaveLength(0);
    // Nothing left to remove.
    sandbox.removeShape();

    run(sandbox, 1, DOWN);
    sandbox.addShape(DEFAULT_SETTINGS);
    expect(getPositions(sandbox)[0].y).toBeLessThan(-100);

    sandbox.removeShape();
    run(sandbox, 1, { ...DOWN, gravity: { x: 1, y: 0 } });
    sandbox.addShape(DEFAULT_SETTINGS);
    expect(getPositions(sandbox)[0].x).toBeLessThan(-200);
  });

  test("adds shapes all over the box without gravity", () => {
    const sandbox = createSingle();
    for (let i = 0; i < 60; i++) sandbox.addShape(DEFAULT_SETTINGS);

    const heights = getPositions(sandbox).map(({ y }) => y);
    expect(heights.length).toBeGreaterThan(40);
    expect(Math.min(...heights)).toBeLessThan(-100);
    expect(Math.max(...heights)).toBeGreaterThan(100);
    expectAllInside(sandbox);
  });

  test("replaces old shapes instead of overfilling the box", () => {
    const sandbox = createSingle();
    sandbox.removeShape();
    const squares: typeof DEFAULT_SETTINGS = {
      ...DEFAULT_SETTINGS,
      kinds: ["square"],
      variety: 0,
    };
    for (let i = 0; i < 160; i++) {
      sandbox.addShape(squares);
      run(sandbox, 10);
    }
    // 70% of the box holds 105 shapes of this size.
    expect(getPositions(sandbox)).toHaveLength(105);
    expectAllInside(sandbox);
  });

  test("never holds more than 300 shapes", () => {
    const sandbox = createSingle();
    run(sandbox, 1);
    const [oldest] = getPositions(sandbox);
    const tiny = { ...DEFAULT_SETTINGS, size: 10, variety: 0 };
    for (let i = 0; i < 400; i++) sandbox.addShape(tiny);

    const positions = getPositions(sandbox);
    expect(positions).toHaveLength(300);
    expect(positions).not.toContainEqual(oldest);
  });
});
