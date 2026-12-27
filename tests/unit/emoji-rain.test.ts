import { beforeEach, describe, expect, it } from "vitest";

import { Pile } from "../../src/app/emoji-rain/lib/pile";
import {
  Rain,
  type Drop,
  type Umbrella,
  type Weather,
} from "../../src/app/emoji-rain/lib/rain";
import { seedRandom } from "./seeded-random";

const WEATHER: Weather = { amount: 1, speed: 1, wind: 0, isPiling: false };
const CLOSED: Umbrella = { x: 0, y: 0, vx: 0, vy: 0, radius: 0 };

function pour(
  seconds: number,
  { fps = 60, weather = WEATHER, umbrella = CLOSED } = {},
) {
  const rain = new Rain();
  rain.resize(1000, 800);
  const landed: Drop[] = [];
  for (let frame = 0; frame < seconds * fps; frame++) {
    landed.push(...rain.step(1 / fps, [["💧"]], weather, umbrella));
  }
  return { rain, landed };
}

beforeEach(() => seedRandom(1));

describe("Rain", () => {
  it("falls as fast and as thick on every screen", () => {
    const [slow, fast] = [30, 144].map((fps) => pour(2, { fps }).rain.drops);
    expect(slow.length).toBeCloseTo(fast.length, -1);
    const lowest = (drops: Drop[]) => Math.max(...drops.map(({ y }) => y));
    expect(Math.abs(lowest(slow) - lowest(fast))).toBeLessThan(25);
  });

  it("keeps the space under an umbrella dry", () => {
    const umbrella = { ...CLOSED, x: 500, y: 300, radius: 95 };
    const { drops } = pour(8, { umbrella }).rain;
    const below = drops.filter(
      ({ x, y }) => Math.abs(x - 500) < 60 && y > 310 && y < 420,
    );
    expect(drops.length).toBeGreaterThan(100);
    expect(below).toHaveLength(0);
  });

  it("reaches both sides when the wind blows", () => {
    const { drops } = pour(8, { weather: { ...WEATHER, wind: 1 } }).rain;
    const low = drops.filter(({ y }) => y > 600);
    expect(low.some(({ x }) => x < 200)).toBe(true);
    expect(low.some(({ x }) => x > 800)).toBe(true);
  });

  it("piles up without leaving the screen", () => {
    const { rain, landed } = pour(12, {
      weather: { ...WEATHER, isPiling: true },
    });
    expect(landed.length).toBeGreaterThan(500);
    expect(rain.fullness).toBeGreaterThan(0.1);
    for (const { x, y } of landed) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(1000);
      expect(y).toBeLessThan(800);
    }
  });
});

describe("Pile", () => {
  it("spreads out instead of growing a tower", () => {
    const pile = new Pile(600);
    const heights = Array.from({ length: 40 }, () => pile.add(300, 15).rest);
    expect(Math.max(...heights)).toBeLessThan(40 * 15);
  });
});
