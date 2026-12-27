import { getGlassSpan, getRadius, type LampShape } from "./shapes";

export const BLOB_COUNT = 14;
const MAX_STEP = 1 / 60;

const BUOYANCY = 0.16;
const DRAG = 1.5;
/** Wax lifts off above this warmth and sinks below it. */
const NEUTRAL_WARMTH = 0.42;
const PULL = 9;
const PULL_REACH = 0.13;

type Blob = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  warmth: number;
  phase: number;
};

/** A point on the lamp, seen from the front. */
export type Spot = { x: number; y: number };

/** A line of sight through the glass, which stays level. */
export type Ray = { x: number; y: number; z: number; dx: number; dz: number };

export type Surroundings = {
  shape: LampShape;
  /** From the bulb, 0 to 1. */
  heat: number;
  /** How far the lamp leans, in radians. */
  tilt: number;
  /** Where the wax is being pulled to. */
  pull: Spot | null;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Warms up at the bottom, rises, cools off at the top, and sinks again. */
export class Wax {
  readonly blobs: Blob[] = Array.from({ length: BLOB_COUNT }, (_, index) => {
    const place = index / (BLOB_COUNT - 1);
    return {
      x: (Math.random() - 0.5) * 0.08,
      y: 0.42 + place * 0.38,
      z: (Math.random() - 0.5) * 0.08,
      vx: 0,
      vy: 0,
      vz: 0,
      radius: 0.019 + ((index * 5) % BLOB_COUNT) * 0.0021,
      warmth: Math.random() * 0.9,
      phase: Math.random() * 7,
    };
  });
  private time = 0;

  step(seconds: number, surroundings: Surroundings) {
    for (let left = seconds; left > 1e-6; left -= MAX_STEP) {
      this.advance(Math.min(left, MAX_STEP), surroundings);
    }
  }

  /** Whether there is wax to grab along a line. */
  isNear({ x, y, z, dx, dz }: Ray) {
    return this.blobs.some((blob) => {
      const aside =
        ((blob.x - x) * dz - (blob.z - z) * dx) / Math.hypot(dx, dz);
      return Math.hypot(aside, blob.y - y) < blob.radius * 1.25;
    });
  }

  private advance(seconds: number, surroundings: Surroundings) {
    const { shape, heat, tilt, pull } = surroundings;
    const { bottom, top } = getGlassSpan(shape);
    const drag = Math.exp(-DRAG * seconds);
    this.time += seconds;

    for (const blob of this.blobs) {
      const level = (blob.y - bottom) / (top - bottom);
      // Only the bottom is warm. Rising wax keeps its heat until the top.
      const isHeating = level < 0.17;
      const speed = isHeating ? 0.24 : level > 0.8 ? 0.2 : 0.022;
      // Bigger blobs take longer to warm through.
      const rate = (speed * 0.034) / blob.radius;
      blob.warmth += ((isHeating ? heat : 0) - blob.warmth) * rate * seconds;

      const lift = clamp(blob.warmth - NEUTRAL_WARMTH, -0.3, 0.4) * BUOYANCY;
      blob.vx -= Math.sin(tilt) * lift * 6 * seconds;
      blob.vy += Math.cos(tilt) * lift * seconds;
      const sway = 0.012 * heat * seconds;
      blob.vx += Math.sin(this.time * 0.31 + blob.phase) * sway;
      blob.vz += Math.cos(this.time * 0.27 + blob.phase * 2) * sway;
      // The current goes up in the middle, and back down along the glass.
      const inward = lift * 9 * seconds;
      blob.vx -= blob.x * inward;
      blob.vz -= blob.z * inward;

      if (pull) {
        const dx = pull.x - blob.x;
        const dy = pull.y - blob.y;
        const grip = Math.max(0, 1 - Math.hypot(dx, dy) / PULL_REACH);
        blob.vx += dx * PULL * grip * seconds;
        blob.vy += dy * PULL * grip * seconds;
      }

      blob.vx *= drag;
      blob.vy *= drag;
      blob.vz *= drag;
      blob.x += blob.vx * seconds;
      blob.y += blob.vy * seconds;
      blob.z += blob.vz * seconds;
    }
    this.separate(seconds);
    for (const blob of this.blobs) this.contain(blob, shape, bottom, top);
  }

  /** Blobs may merge, but not pile up in one spot. */
  private separate(seconds: number) {
    this.blobs.forEach((a, index) => {
      for (const b of this.blobs.slice(index + 1)) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        const distance = Math.hypot(dx, dy, dz) || 0.001;
        const overlap = (a.radius + b.radius) * 1.15 - distance;
        if (overlap <= 0) continue;
        const push = (overlap / distance) * 3 * seconds;
        a.vx -= dx * push;
        a.vy -= dy * push;
        a.vz -= dz * push;
        b.vx += dx * push;
        b.vy += dy * push;
        b.vz += dz * push;
      }
    });
  }

  private contain(blob: Blob, shape: LampShape, bottom: number, top: number) {
    const lowest = bottom + blob.radius * 0.3;
    const highest = top - blob.radius * 0.9;
    if (blob.y < lowest || blob.y > highest) blob.vy *= -0.2;
    blob.y = clamp(blob.y, lowest, highest);

    const reach = Math.max(0.001, getRadius(shape, blob.y) - blob.radius);
    const distance = Math.hypot(blob.x, blob.z);
    if (distance <= reach) return;
    const [nx, nz] = [blob.x / distance, blob.z / distance];
    const outward = blob.vx * nx + blob.vz * nz;
    blob.x = nx * reach;
    blob.z = nz * reach;
    if (outward <= 0) return;
    blob.vx -= outward * nx;
    blob.vz -= outward * nz;
  }
}
