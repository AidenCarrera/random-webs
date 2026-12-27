import {
  BufferGeometry,
  Float32BufferAttribute,
  Quaternion,
  Vector3,
} from "three";

import { between, type Random } from "../random";
import {
  mix,
  part,
  pickDirection,
  type Motion,
  type Paint,
  type Triple,
} from "./shapes";

/** Outlines that point up, around 0, 0. */
const LEAVES = {
  oval: [
    [0, -1],
    [0.42, -0.2],
    [0, 1],
    [-0.42, -0.2],
  ],
  round: [
    [0, -0.8],
    [0.7, -0.3],
    [0.6, 0.5],
    [0, 0.85],
    [-0.6, 0.5],
    [-0.7, -0.3],
  ],
  needles: [
    [0, -0.2],
    [0.95, 0.5],
    [0.08, 0.12],
    [0.5, 1.1],
    [0, 0.2],
    [-0.5, 1.1],
    [-0.08, 0.12],
    [-0.95, 0.5],
  ],
  maple: [
    [0, -0.7],
    [0.18, -0.2],
    [0.95, -0.35],
    [0.36, 0.14],
    [0.72, 0.75],
    [0.17, 0.42],
    [0, 1.15],
    [-0.17, 0.42],
    [-0.72, 0.75],
    [-0.36, 0.14],
    [-0.95, -0.35],
    [-0.18, -0.2],
  ],
} satisfies Record<string, [number, number][]>;

type CrownOptions = {
  center: Triple;
  radius: Triple;
  count: number;
  size: number;
  shape: keyof typeof LEAVES;
  dark: string;
  light: string;
  random: Random;
  sway?: number;
  /** Below 1, leaves only grow on the upper side. */
  bottom?: number;
};

/** A crown of single leaves, shaded as one soft shape. */
export function leaves({
  center,
  radius,
  count,
  size,
  shape,
  dark,
  light,
  random,
  sway = 0.05,
  bottom = 1,
}: CrownOptions) {
  const outline = LEAVES[shape];
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const motions: number[] = [];
  const index: number[] = [];
  const middle = new Vector3(...center);
  const reach = new Vector3(...radius);
  const facing = new Vector3();
  const turn = new Quaternion();
  const spin = new Quaternion();
  const front = new Vector3(0, 0, 1);

  for (let leaf = 0; leaf < count; leaf += 1) {
    const outward = pickDirection(random, -bottom);
    const depth = Math.cbrt(between(random, 0.25, 1));
    const spot = outward
      .clone()
      .multiplyScalar(depth)
      .multiply(reach)
      .add(middle);

    facing
      .set(random() - 0.5, random() - 0.5, random() - 0.5)
      .multiplyScalar(1.5)
      .add(outward);
    facing.y += 0.5;
    turn.setFromUnitVectors(front, facing.normalize());
    turn.multiply(spin.setFromAxisAngle(front, random() * Math.PI * 2));

    const normal = outward
      .clone()
      .add(new Vector3(0, 0.35, 0))
      .normalize();
    const brightness =
      (outward.y + 1) * 0.33 +
      (depth - 0.63) * 0.7 +
      between(random, -0.16, 0.16);
    const color = mix(dark, light, brightness);
    const length = size * between(random, 0.75, 1.2);
    const first = positions.length / 3;
    for (const [x, y] of [[0, 0], ...outline]) {
      const corner = new Vector3(x, y, 0)
        .multiplyScalar(length)
        .applyQuaternion(turn)
        .add(spot);
      positions.push(...corner);
      normals.push(...normal);
      colors.push(color.r, color.g, color.b);
      motions.push(sway, 0, 0, 0);
    }
    outline.forEach((_, corner) => {
      const next = (corner + 1) % outline.length;
      index.push(first, first + 1 + corner, first + 1 + next);
    });
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setAttribute("motion", new Float32BufferAttribute(motions, 4));
  return geometry.setIndex(index);
}

/** A curved blade of grass, or a petal, that leans outward. */
export function blade(
  length: number,
  width: number,
  lean: number,
  tip = 0.05,
  steps = 5,
) {
  const positions: number[] = [];
  const index: number[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const along = step / steps;
    const half = (width / 2) * (Math.sin(Math.PI * (0.18 + along * 0.8)) + tip);
    const out = lean * along ** 2 * length;
    const up = length * along * (1 - lean * along * 0.35);
    positions.push(
      -half,
      up,
      out,
      0,
      up - half * 0.3,
      out + half * 0.25,
      half,
      up,
      out,
    );
    if (step === 0) continue;
    const last = step * 3;
    index.push(last - 3, last - 2, last, last - 2, last + 1, last);
    index.push(last - 2, last - 1, last + 1, last - 1, last + 2, last + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** A thin leaf, petal, or fin. Both of its sides catch the light from above. */
export function petal(
  shape: BufferGeometry,
  color: Paint,
  position: Triple,
  turn: Triple,
  motion?: Motion,
) {
  const geometry = part(shape, color, position, turn, motion);
  const normals = geometry.getAttribute("normal");
  const normal = new Vector3();
  for (let index = 0; index < normals.count; index += 1) {
    normal.fromBufferAttribute(normals, index);
    if (normal.y < 0) normal.negate();
    normal.y += 0.5;
    normals.setXYZ(index, ...normal.normalize().toArray());
  }
  return geometry;
}
