import type { ShapeKind } from "./shapes";

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };

export const MIN_SIDE = 220;
/** How thick the walls are drawn. */
export const FRAME = 16;

const EDGE = FRAME + 8;

const between = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** The largest box that fits below the toolbar. */
export const getMaxSize = (stage: Size): Size => ({
  width: Math.max(MIN_SIDE, Math.floor(stage.width - 2 * EDGE)),
  height: Math.max(MIN_SIDE, Math.floor(stage.height - 2 * EDGE)),
});

/** Keeps the box on screen. Sides that weren't chosen get a default. */
export function fitBox(chosen: Partial<Size>, stage: Size): Size {
  const max = getMaxSize(stage);
  const { width = 860, height = Math.min(640, max.height) } = chosen;
  return {
    width: Math.round(between(width, MIN_SIDE, max.width)),
    height: Math.round(between(height, MIN_SIDE, max.height)),
  };
}

export const RANGES = {
  bounce: { min: 0, max: 100, step: 5 },
  speed: { min: 10, max: 200, step: 10 },
  size: { min: 15, max: 120, step: 5 },
  variety: { min: 0, max: 80, step: 5 },
};

export type Settings = {
  /** A percentage of the speed kept after hitting something. */
  bounce: number;
  /** A percentage of real time. */
  speed: number;
  /** What Add drops in. */
  kinds: ShapeKind[];
  /** The average size of new shapes, in pixels. */
  size: number;
  /** How far new shapes stray from that size, as a percentage. */
  variety: number;
};

export const DEFAULT_SETTINGS: Settings = {
  bounce: 90,
  speed: 100,
  kinds: ["square", "circle"],
  size: 40,
  variety: 50,
};

// Gravity is a direction whose length is its strength: 1 is normal.
export const DEFAULT_GRAVITY: Point = { x: 0, y: 1 };
export const MAX_GRAVITY = 2;

export function limitLength({ x, y }: Point, max: number): Point {
  const length = Math.hypot(x, y);
  return length > max
    ? { x: (x * max) / length, y: (y * max) / length }
    : { x, y };
}
