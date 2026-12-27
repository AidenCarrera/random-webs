import { beforeEach, describe, expect, it } from "vitest";

import {
  Flock,
  getPersonalSpace,
} from "../../src/app/boids-simulator/lib/flock";
import {
  changeRule,
  PARAMETERS,
  PRESETS,
  randomizeRules,
  type Rules,
} from "../../src/app/boids-simulator/lib/rules";
import type { Settings } from "../../src/app/boids-simulator/lib/settings";
import { Walls } from "../../src/app/boids-simulator/lib/walls";
import { seedRandom } from "./seeded-random";

const WIDTH = 900;
const HEIGHT = 600;
const IDLE = { x: 0, y: 0, pull: 0 };

const DEFAULT_SETTINGS: Settings = {
  rules: PRESETS.Balanced,
  coloring: "Mixed",
  hasTrails: false,
  hasBounce: false,
  hasHawk: false,
  isSplitByColor: false,
  hasStats: false,
};

const withRules = (change: Partial<Rules>): Settings => ({
  ...DEFAULT_SETTINGS,
  rules: { ...DEFAULT_SETTINGS.rules, count: 300, ...change },
});

function run(settings: Settings, steps: number, pointer = IDLE) {
  const flock = new Flock(WIDTH, HEIGHT);
  for (let step = 0; step < steps; step++) flock.step(1, settings, pointer);
  return flock;
}

const average = (values: Float32Array) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

/** 1 when everyone flies the same way, and near 0 when nobody does. */
const getOrder = ({ vx, vy }: Flock) =>
  Math.hypot(
    average(vx.map((value, i) => value / Math.hypot(value, vy[i]))),
    average(vy.map((value, i) => value / Math.hypot(value, vx[i]))),
  );

beforeEach(() => seedRandom(1));

describe("Flock", () => {
  it("lines up through alignment alone", () => {
    const loners = withRules({ alignment: 0, cohesion: 0, separation: 0 });
    const flock = withRules({ alignment: 2.5, cohesion: 0, vision: 120 });
    expect(getOrder(run(loners, 400))).toBeLessThan(0.3);
    expect(getOrder(run(flock, 400))).toBeGreaterThan(0.7);
  });

  it.each(Object.entries(PRESETS))("%s stays in bounds", (_, preset) => {
    const rules = { ...preset, count: 300 };
    for (const hasBounce of [true, false]) {
      const flock = run({ ...DEFAULT_SETTINGS, rules, hasBounce }, 100);
      expect(flock.count).toBe(rules.count);
      for (let i = 0; i < flock.count; i++) {
        expect(Math.abs(flock.x[i] - WIDTH / 2)).toBeLessThan(WIDTH / 2 + 11);
        expect(Math.abs(flock.y[i] - HEIGHT / 2)).toBeLessThan(HEIGHT / 2 + 11);
        const speed = Math.hypot(flock.vx[i], flock.vy[i]);
        expect(speed).toBeGreaterThan(rules.minSpeed - 0.001);
        expect(speed).toBeLessThan(rules.maxSpeed + 0.001);
      }
    }
  });

  it("gathers around a pointer, and clears out when it repels", () => {
    const center = { x: WIDTH / 2, y: HEIGHT / 2 };
    const countNear = ({ x, y }: Flock) =>
      x.filter((value, i) => Math.hypot(value - center.x, y[i] - center.y) < 90)
        .length;
    const settings = withRules({ count: 300 });
    const drawn = countNear(run(settings, 200, { ...center, pull: 1 }));
    const driven = countNear(run(settings, 200, { ...center, pull: -1 }));
    expect(drawn).toBeGreaterThan(driven + 20);
    expect(driven).toBeLessThan(3);
  });

  it("never lets anyone through a wall", () => {
    const flock = new Flock(WIDTH, HEIGHT);
    const settings = {
      ...withRules({ maxSpeed: 10, minSpeed: 6, steering: 0.12 }),
      hasBounce: true,
    };
    const x = WIDTH / 2;
    flock.walls.add([
      { x, y: 0 },
      { x, y: HEIGHT },
    ]);
    // Everyone starts on the left, clear of the wall.
    flock.populate(settings.rules);
    flock.x.forEach((value, i) => (flock.x[i] = value * 0.4));
    for (let step = 0; step < 300; step++) flock.step(1.8, settings, IDLE);
    expect(Math.max(...flock.x)).toBeLessThan(x);
  });

  it("doesn't favor a direction when boids only see a few others", () => {
    const rules = { count: 500, attention: 16, vision: 140 };
    let driftX = 0;
    let driftY = 0;
    for (let round = 0; round < 6; round++) {
      const { vx, vy } = run(withRules(rules), 60);
      driftX += average(vx) / 6;
      driftY += average(vy) / 6;
    }
    // It used to be over 2, up and to the left, every time.
    expect(Math.hypot(driftX, driftY)).toBeLessThan(1.5);
  });

  it("keeps its shape when the window changes", () => {
    const flock = run(withRules({}), 10);
    const before = flock.x[0] / WIDTH;
    flock.resize(300, 200);
    expect(flock.x[0] / 300).toBeCloseTo(before);
  });
});

describe("Walls", () => {
  const draw = () => {
    const walls = new Walls();
    walls.resize(WIDTH, HEIGHT, 1, 1);
    walls.add([
      { x: 100, y: 200 },
      { x: 500, y: 200 },
    ]);
    return walls;
  };

  it("erases only the part under the eraser", () => {
    const walls = draw();
    walls.erase([
      { x: 300, y: 100 },
      { x: 300, y: 300 },
    ]);
    expect(walls.segments).toHaveLength(2);
    expect(walls.segments[0][1].x).toBeCloseTo(280, 0);
    expect(walls.segments[1][0].x).toBeCloseTo(320, 0);
    // Boids can fly through the gap, and still turn away from the rest.
    expect(walls.find(300, 200)?.closeness ?? 0).toBeLessThan(0.6);
    expect(walls.find(200, 200)?.closeness).toBe(1);
  });

  it("erases dots and whole walls, but nothing out of reach", () => {
    const walls = draw();
    const dot = { x: 700, y: 400 };
    walls.add([dot, dot]);
    walls.erase([
      { x: 300, y: 300 },
      { x: 700, y: 300 },
    ]);
    expect(walls.segments).toHaveLength(2);
    walls.erase([dot, dot]);
    expect(walls.segments).toHaveLength(1);
    walls.erase([
      { x: 100, y: 205 },
      { x: 500, y: 205 },
    ]);
    expect(walls.segments).toEqual([]);
    expect(walls.find(300, 200)).toBeNull();
  });
});

describe("rules", () => {
  it("asks for more room with more vision and separation", () => {
    expect(getPersonalSpace(72, 0)).toBe(0);
    expect(getPersonalSpace(140, 3)).toBeGreaterThan(getPersonalSpace(24, 3));
    expect(getPersonalSpace(100, 3)).toBeLessThan(100);
  });

  it("never lets the slowest be faster than the fastest", () => {
    const rules = PRESETS.Balanced;
    expect(changeRule(rules, "minSpeed", 9).maxSpeed).toBe(9);
    expect(changeRule(rules, "maxSpeed", 1).minSpeed).toBe(1);
  });

  it.each(Object.entries(PRESETS))("%s fits the sliders", (_, rules) => {
    for (const { key, min, max, step } of PARAMETERS) {
      expect(rules[key]).toBeGreaterThanOrEqual(min);
      expect(rules[key]).toBeLessThanOrEqual(max);
      const steps = (rules[key] - min) / step;
      expect(steps).toBeCloseTo(Math.round(steps), 6);
    }
  });

  it("randomizes to rules the sliders can show", () => {
    for (let roll = 0; roll < 200; roll++) {
      const rules = randomizeRules();
      expect(rules.minSpeed).toBeLessThanOrEqual(rules.maxSpeed);
      for (const { key, min, max, step } of PARAMETERS) {
        expect(rules[key]).toBeGreaterThanOrEqual(min);
        expect(rules[key]).toBeLessThanOrEqual(max);
        const steps = (rules[key] - min) / step;
        expect(steps).toBeCloseTo(Math.round(steps), 6);
      }
    }
  });
});
