import { Vector3 } from "three";

const TAU = Math.PI * 2;
/** Points this far apart around a circle never line up. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export type Shape = {
  name: string;
  /** From the first cube to the last. */
  colors: readonly [string, string];
  /** Finds where a cube belongs, `time` seconds in. */
  place: (index: number, count: number, time: number, out: Vector3) => void;
  /** How far the whole shape has turned by then, in radians. */
  turn: (time: number) => number;
  /** How big the cubes are, if not normal. */
  cubeScale?: number;
};

const spin = (time: number) => time * 0.18;
const stayPut = () => 0;
/** Never turns so far that a flat shape can't be recognized. */
export const sway = (time: number) => Math.sin(time * 0.5) * 0.4;

/** A number from 0 to 1 that looks random but stays the same for each index. */
function scatter(index: number) {
  const x = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function followKnot(turn: number, out: Vector3) {
  const reach = 2 + Math.cos(3 * turn);
  return out
    .set(
      reach * Math.cos(2 * turn),
      reach * Math.sin(2 * turn),
      Math.sin(3 * turn),
    )
    .multiplyScalar(0.78);
}

// Reused, because places are worked out for every cube on every frame.
const center = new Vector3();
const ahead = new Vector3();
const forward = new Vector3();
const outward = new Vector3();
const sideways = new Vector3();

export const SHAPES: Shape[] = [
  {
    name: "Sphere",
    colors: ["#3b82f6", "#f0abfc"],
    turn: spin,
    place(index, count, _time, out) {
      const y = 1 - (2 * (index + 0.5)) / count;
      const radius = Math.sqrt(1 - y * y);
      const angle = index * GOLDEN_ANGLE;
      out
        .set(Math.cos(angle) * radius, y, Math.sin(angle) * radius)
        .multiplyScalar(2.2);
    },
  },
  {
    name: "Block",
    colors: ["#f97316", "#fde047"],
    turn: spin,
    place(index, count, _time, out) {
      const side = Math.ceil(Math.cbrt(count));
      out
        .set(
          index % side,
          Math.floor(index / side) % side,
          Math.floor(index / side ** 2),
        )
        .subScalar((side - 1) / 2)
        .multiplyScalar(3.4 / (side - 1));
    },
  },
  {
    name: "Tide",
    colors: ["#0891b2", "#a7f3d0"],
    turn: spin,
    place(index, count, time, out) {
      const side = Math.ceil(Math.sqrt(count));
      const x = ((index % side) / (side - 1) - 0.5) * 7;
      const z = (Math.floor(index / side) / (side - 1) - 0.5) * 7;
      const wave =
        Math.sin(x * 1.2 + time * 1.7) * Math.cos(z * 1.1 + time * 1.3);
      out.set(x, wave * 0.55 - 0.6, z);
    },
  },
  {
    name: "Galaxy",
    colors: ["#fcd34d", "#7c3aed"],
    turn: stayPut,
    place(index, count, time, out) {
      const distance = (index + 0.5) / count;
      const radius = 0.2 + 3 * distance;
      const arm = ((index % 3) / 3) * TAU;
      const stray = (scatter(index) - 0.5) * (0.4 + distance);
      const angle = arm + radius * 1.4 + stray + time * 0.3;
      const height = (scatter(index + count) - 0.5) * 0.4 * (1 - distance);
      out
        .set(Math.cos(angle) * radius, height, Math.sin(angle) * radius)
        // Tilted, so its arms show from the side.
        .applyAxisAngle(outward.set(1, 0, 0), 0.6);
    },
  },
  {
    name: "Knot",
    colors: ["#ef4444", "#f9a8d4"],
    turn: spin,
    place(index, count, time, out) {
      // Fewer cubes make a thinner tube, so it never falls apart into rings.
      const ringSize = Math.max(3, Math.round(Math.sqrt(count) / 4));
      const rings = Math.ceil(count / ringSize);
      const along = (Math.floor(index / ringSize) / rings) * TAU + time * 0.12;
      const around = ((index % ringSize) / ringSize) * TAU + time * 0.6;

      followKnot(along, center);
      followKnot(along + 0.01, ahead);
      forward.subVectors(ahead, center);
      outward.addVectors(ahead, center);
      sideways.crossVectors(forward, outward).normalize();
      outward.crossVectors(sideways, forward).normalize();
      out
        .copy(center)
        .addScaledVector(outward, Math.cos(around) * 0.32)
        .addScaledVector(sideways, Math.sin(around) * 0.32);
    },
  },
  {
    name: "Heart",
    colors: ["#be123c", "#fda4af"],
    turn: sway,
    place(index, count, time, out) {
      const angle = index * GOLDEN_ANGLE;
      const distance = Math.sqrt((index + 0.5) / count);
      const beat = 1 + 0.07 * Math.max(0, Math.sin(time * 5)) ** 6;
      const thickness = 0.95 * Math.sqrt(1 - distance ** 2);
      out
        .set(
          16 * Math.sin(angle) ** 3,
          13 * Math.cos(angle) -
            5 * Math.cos(2 * angle) -
            2 * Math.cos(3 * angle) -
            Math.cos(4 * angle),
          0,
        )
        .multiplyScalar(0.15 * distance)
        .setZ(index % 2 ? thickness : -thickness)
        .multiplyScalar(beat);
    },
  },
];
