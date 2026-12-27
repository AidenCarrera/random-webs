import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Euler,
  Float32BufferAttribute,
  IcosahedronGeometry,
  LatheGeometry,
  MathUtils,
  Matrix4,
  Quaternion,
  Vector2,
  Vector3,
} from "three";
import { SimplexNoise } from "three/addons/math/SimplexNoise.js";
import {
  mergeGeometries,
  mergeVertices,
} from "three/addons/utils/BufferGeometryUtils.js";

import { between, createRandom, type Random } from "../random";

export type Triple = [x: number, y: number, z: number];

export type Paint =
  string | Color | ((point: Vector3, normal: Vector3) => string | Color);

type Amount = number | ((point: Vector3) => number);

/** How the shader moves and lights a part. */
export type Motion = {
  sway?: Amount;
  /** Folds a wing at x = 0. */
  flap?: Amount;
  glow?: Amount;
};

const noise = new SimplexNoise({ random: createRandom(3) });

export const getNoise = ({ x, y, z }: Vector3, scale: number) =>
  noise.noise3d(x * scale, y * scale, z * scale);

export const mix = (from: string, to: string, part: number) =>
  new Color(from).lerp(new Color(to), MathUtils.clamp(part, 0, 1));

/** Gives a shape its color and motion, which every part of a model needs. */
export function paint(
  geometry: BufferGeometry,
  color: Paint,
  { sway = 0, flap = 0, glow = 0 }: Motion = {},
) {
  const positions = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  const point = new Vector3();
  const normal = new Vector3();
  const shade = new Color();
  const colors: number[] = [];
  const motions: number[] = [];

  for (let index = 0; index < positions.count; index += 1) {
    point.fromBufferAttribute(positions, index);
    normal.fromBufferAttribute(normals, index);
    shade.set(typeof color === "function" ? color(point, normal) : color);
    colors.push(shade.r, shade.g, shade.b);
    // The third is for tails, which are only known once they're whole.
    for (const amount of [sway, flap, 0, glow]) {
      motions.push(typeof amount === "function" ? amount(point) : amount);
    }
  }

  const painted = new BufferGeometry();
  painted.setAttribute("position", positions);
  painted.setAttribute("normal", normals);
  painted.setAttribute("color", new Float32BufferAttribute(colors, 3));
  painted.setAttribute("motion", new Float32BufferAttribute(motions, 4));
  painted.setIndex(
    geometry.getIndex() ??
      Array.from({ length: positions.count }, (_, index) => index),
  );
  return painted;
}

/** Moves, turns, and scales a shape. */
export function place(
  geometry: BufferGeometry,
  position: Triple,
  turn: Triple = [0, 0, 0],
  scale: number | Triple = 1,
) {
  return geometry.applyMatrix4(
    new Matrix4().compose(
      new Vector3(...position),
      // Leans first, then turns around.
      new Quaternion().setFromEuler(new Euler(...turn, "YXZ")),
      typeof scale === "number"
        ? new Vector3().setScalar(scale)
        : new Vector3(...scale),
    ),
  );
}

/** A painted shape in its place, which is what most models are made of. */
export const part = (
  shape: BufferGeometry,
  color: Paint,
  position: Triple,
  turn?: Triple,
  motion?: Motion,
) => place(paint(shape, color, motion), position, turn);

export const join = (...parts: (BufferGeometry | BufferGeometry[])[]) =>
  mergeGeometries(parts.flat());

/** A shape turned on a lathe, from [radius, height] pairs. */
export const lathe = (profile: [number, number][], segments = 24) =>
  new LatheGeometry(
    profile.map(([radius, height]) => new Vector2(radius, height)),
    segments,
  );

export const ball = (detail = 6) =>
  mergeVertices(
    new IcosahedronGeometry(1, detail)
      .deleteAttribute("uv")
      .deleteAttribute("normal"),
  );

/** Moves every point of a shape and works out its new normals. */
export function bend(geometry: BufferGeometry, move: (point: Vector3) => void) {
  const positions = geometry.getAttribute("position");
  const point = new Vector3();
  for (let index = 0; index < positions.count; index += 1) {
    point.fromBufferAttribute(positions, index);
    move(point);
    positions.setXYZ(index, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export const oval = (size: Triple, detail = 6) =>
  bend(ball(detail), (point) => point.multiply(new Vector3(...size)));

/** Evenly spread over a ball, or over its part above the lowest height. */
export function pickDirection(random: Random, lowest = -1) {
  const turn = random() * Math.PI * 2;
  const height = between(random, lowest, 1);
  const flat = Math.sqrt(1 - height ** 2);
  return new Vector3(Math.cos(turn) * flat, height, Math.sin(turn) * flat);
}

/** A stone, made by cutting pieces off a ball. */
export function rock(
  seed: number,
  size: Triple,
  { cuts = 13, roughness = 1, detail = 12 } = {},
) {
  const random = createRandom(seed);
  const planes = Array.from({ length: cuts }, () => ({
    normal: pickDirection(random),
    distance: between(random, 0.55, 0.86),
  }));
  const shift = new Vector3(seed * 3.1, seed * 1.7, 0);
  return bend(ball(detail), (point) => {
    for (const { normal, distance } of planes) {
      const past = point.dot(normal) - distance;
      if (past > 0) point.addScaledVector(normal, -past * 0.93);
    }
    const spot = point.clone().add(shift);
    point.multiplyScalar(
      1 + (getNoise(spot, 1.4) * 0.07 + getNoise(spot, 5) * 0.022) * roughness,
    );
    point.multiply(new Vector3(...size));
  });
}

type StonePaint = { dark?: string; light?: string; moss?: number };

/** Weathered stone, with moss where rain would settle. */
export const stonePaint =
  ({ dark = "#4d4f50", light = "#9a978e", moss = 0 }: StonePaint = {}) =>
  (point: Vector3, normal: Vector3) => {
    const spots = getNoise(point, 2.2) * 0.3 + getNoise(point, 9) * 0.2;
    const color = mix(dark, light, 0.5 + spots + normal.y * 0.18);
    const growth = normal.y + getNoise(point, 2.6) * 0.45 - 1.25 + moss;
    return color.lerp(
      mix("#46562c", "#808f4c", 0.45 + getNoise(point, 12) * 0.5),
      MathUtils.smoothstep(growth, -0.12, 0.14) * 0.9,
    );
  };

export const barkPaint = (dark: string, light: string) => (point: Vector3) =>
  mix(
    dark,
    light,
    0.4 + noise.noise3d(point.x * 14, point.y * 4, point.z * 14) * 0.5,
  );

/** A branch along some points, from one thickness to another. */
export function tube(points: Triple[], from: number, to: number, sides = 7) {
  const curve = new CatmullRomCurve3(
    points.map((point) => new Vector3(...point)),
  );
  const steps = Math.max(2, (points.length - 1) * 5);
  const frames = curve.computeFrenetFrames(steps);
  const positions: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];

  for (let step = 0; step <= steps; step += 1) {
    const center = curve.getPointAt(step / steps);
    const radius = MathUtils.lerp(from, to, step / steps);
    for (let side = 0; side <= sides; side += 1) {
      const angle = (side / sides) * Math.PI * 2;
      const normal = frames.normals[step]
        .clone()
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(frames.binormals[step], Math.sin(angle));
      positions.push(...center.clone().addScaledVector(normal, radius));
      normals.push(...normal);
      if (step === steps || side === sides) continue;
      const corner = step * (sides + 1) + side;
      const above = corner + sides + 1;
      index.push(corner, corner + 1, above, above, corner + 1, above + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  return geometry.setIndex(index);
}
