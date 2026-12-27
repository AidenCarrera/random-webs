import { describe, expect, it } from "vitest";

import { Pen, type PenInput } from "../../src/app/mandala-maker/lib/pen";
import {
  getColor,
  type Brush,
  type Style,
} from "../../src/app/mandala-maker/lib/strokes";

const style = (brush: Brush): Style => ({
  brush,
  colors: ["#ffffff"],
  size: 10,
  segments: 8,
  isMirrored: false,
});

const at = (x: number, time: number, pressure: number | null = null) =>
  ({ x, y: 0, time, pressure }) satisfies PenInput;

const lineWidth = (brush: Brush, msPerStep: number, pressure?: number) => {
  const pen = new Pen(style(brush), at(0, 0, pressure), 0);
  for (let i = 1; i <= 30; i++) pen.moveTo(at(i * 10, i * msPerStep, pressure));
  return pen.lastPoint.width;
};

describe("getColor", () => {
  it("keeps a single color", () => {
    expect(getColor(["#00ffea"], 1234)).toEqual([0, 255, 234]);
  });

  it("blends through every color and back to the first", () => {
    const colors = ["#000000", "#ffffff"];
    const samples = Array.from({ length: 500 }, (_, i) => getColor(colors, i));
    const reds = samples.map(([red]) => red);
    expect(Math.min(...reds)).toBeCloseTo(0);
    expect(Math.max(...reds)).toBeCloseTo(255);
    // No sudden jumps, including where the cycle starts over.
    reds.slice(1).forEach((red, i) => {
      expect(Math.abs(red - reds[i])).toBeLessThan(2);
    });
  });
});

describe("Pen", () => {
  it("skips tiny movements and measures the rest", () => {
    const pen = new Pen(style("Line"), at(0, 0), 100);
    expect(pen.moveTo(at(1, 10))).toBe(false);
    expect(pen.moveTo(at(5, 20))).toBe(true);
    expect(pen.stroke.points).toHaveLength(2);
    expect(pen.lastPoint.distance).toBe(105);
  });

  it("spaces dots so they don't touch", () => {
    const pen = new Pen(style("Dots"), at(0, 0), 0);
    for (let x = 1; x <= 200; x++) pen.moveTo(at(x, x));
    const [first, second] = pen.stroke.points;
    expect(second.x - first.x).toBeGreaterThan(style("Dots").size);
  });

  it("thins ink when drawing fast, but not lines", () => {
    expect(lineWidth("Ink", 2)).toBeLessThan(lineWidth("Ink", 40));
    expect(lineWidth("Line", 2)).toBe(10);
  });

  it("follows pen pressure instead of speed", () => {
    expect(lineWidth("Ink", 10, 0.1)).toBeLessThan(lineWidth("Ink", 10, 0.9));
  });
});
