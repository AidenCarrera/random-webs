/** x runs east, y runs south, and z is up, all in meters. */
export type Vec3 = [x: number, y: number, z: number];

type Capsule = { kind: "capsule"; from: Vec3; to: Vec3; radius: number };
type Box = {
  kind: "box";
  center: Vec3;
  /** Half its size along each of its own axes. */
  half: Vec3;
  axes: [Vec3, Vec3, Vec3];
};

export type Solid = Capsule | Box;
type SolidHit = { distance: number; normal: Vec3 };

export const dot = (a: Vec3, b: Vec3) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const subtract = (a: Vec3, b: Vec3): Vec3 => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];

/** The point `distance` along a ray. */
export const along = (
  origin: Vec3,
  direction: Vec3,
  distance: number,
): Vec3 => [
  origin[0] + direction[0] * distance,
  origin[1] + direction[1] * distance,
  origin[2] + direction[2] * distance,
];

const rotateFlat = ([x, y, z]: Vec3, angle: number): Vec3 => [
  x * Math.cos(angle) - y * Math.sin(angle),
  x * Math.sin(angle) + y * Math.cos(angle),
  z,
];

export const bone = (from: Vec3, to: Vec3, radius: number): Solid => ({
  kind: "capsule",
  from,
  to,
  radius,
});

export const ball = (at: Vec3, radius: number) => bone(at, at, radius);

/** A box that can lean back by `tilt`, then turn around by `turn`. */
export const block = (
  center: Vec3,
  [width, depth, height]: Vec3,
  { turn = 0, tilt = 0 } = {},
): Solid => ({
  kind: "box",
  center,
  half: [width / 2, depth / 2, height / 2],
  axes: [
    rotateFlat([1, 0, 0], turn),
    rotateFlat([0, Math.cos(tilt), Math.sin(tilt)], turn),
    rotateFlat([0, -Math.sin(tilt), Math.cos(tilt)], turn),
  ],
});

/** Turns a solid around the origin, then moves it. */
export function place(solid: Solid, [x, y, z]: Vec3, turn: number): Solid {
  const move = (point: Vec3): Vec3 => {
    const turned = rotateFlat(point, turn);
    return [turned[0] + x, turned[1] + y, turned[2] + z];
  };
  if (solid.kind === "capsule") {
    return { ...solid, from: move(solid.from), to: move(solid.to) };
  }
  const [a, b, c] = solid.axes;
  return {
    ...solid,
    center: move(solid.center),
    axes: [rotateFlat(a, turn), rotateFlat(b, turn), rotateFlat(c, turn)],
  };
}

/** Finds the point of a capsule's core that is closest to another point. */
function getCorePoint({ from, to }: Capsule, point: Vec3): Vec3 {
  const core = subtract(to, from);
  const length = dot(core, core);
  if (length === 0) return from;
  const share = dot(subtract(point, from), core) / length;
  return along(from, core, Math.min(1, Math.max(0, share)));
}

function hitCapsule(
  capsule: Capsule,
  origin: Vec3,
  direction: Vec3,
): SolidHit | null {
  const { from, to, radius } = capsule;
  const core = subtract(to, from);
  const start = subtract(origin, from);
  const length = dot(core, core);
  const coreDirection = dot(core, direction);
  const coreStart = dot(core, start);

  // The round side: an endless cylinder that only counts between both ends.
  const a = length - coreDirection ** 2;
  const b = length * dot(direction, start) - coreStart * coreDirection;
  const c = length * dot(start, start) - coreStart ** 2 - radius ** 2 * length;
  const inside = b * b - a * c;
  if (inside < 0) return null;
  let distance = (-b - Math.sqrt(inside)) / a;
  const position = coreStart + distance * coreDirection;

  // Past either end, or without any length, it's a ball.
  if (!(position > 0 && position < length)) {
    const end = position <= 0 ? start : subtract(origin, to);
    const towards = dot(direction, end);
    const inBall = towards ** 2 - dot(end, end) + radius ** 2;
    if (inBall < 0) return null;
    distance = -towards - Math.sqrt(inBall);
  }
  if (distance <= 0) return null;

  const point = along(origin, direction, distance);
  const [x, y, z] = subtract(point, getCorePoint(capsule, point));
  return { distance, normal: [x / radius, y / radius, z / radius] };
}

function hitBox(
  { center, half, axes }: Box,
  origin: Vec3,
  direction: Vec3,
): SolidHit | null {
  const offset = subtract(center, origin);
  let near = 0;
  let far = Infinity;
  let normal: Vec3 | null = null;

  // The ray is inside the box while it's between all three pairs of sides.
  for (let i = 0; i < 3; i++) {
    const position = dot(axes[i], offset);
    const speed = dot(axes[i], direction);
    if (Math.abs(speed) < 1e-9) {
      if (Math.abs(position) > half[i]) return null;
      continue;
    }
    const enter = (position - Math.sign(speed) * half[i]) / speed;
    const leave = (position + Math.sign(speed) * half[i]) / speed;
    if (enter > near) {
      near = enter;
      normal = axes[i];
    }
    far = Math.min(far, leave);
    if (near > far) return null;
  }
  return normal && { distance: near, normal };
}

export const hitSolid = (solid: Solid, origin: Vec3, direction: Vec3) =>
  solid.kind === "capsule"
    ? hitCapsule(solid, origin, direction)
    : hitBox(solid, origin, direction);

/** How far a point is from the surface. Negative or zero means it's inside. */
export function getDistance(solid: Solid, point: Vec3) {
  if (solid.kind === "capsule") {
    const gap = subtract(point, getCorePoint(solid, point));
    return Math.hypot(...gap) - solid.radius;
  }
  const offset = subtract(point, solid.center);
  const outside = solid.axes.map((axis, i) =>
    Math.max(0, Math.abs(dot(axis, offset)) - solid.half[i]),
  );
  return Math.hypot(...outside);
}

/** A ball that contains every solid, to rule out most rays quickly. */
export function getBounds(solids: Solid[]) {
  const corners = solids.flatMap((solid) => {
    const reach =
      solid.kind === "capsule" ? solid.radius : Math.hypot(...solid.half);
    const points =
      solid.kind === "capsule" ? [solid.from, solid.to] : [solid.center];
    return points.map((point) => ({ point, reach }));
  });
  const middle = ([0, 1, 2] as const).map((i) => {
    const low = Math.min(
      ...corners.map(({ point, reach }) => point[i] - reach),
    );
    const high = Math.max(
      ...corners.map(({ point, reach }) => point[i] + reach),
    );
    return (low + high) / 2;
  }) as Vec3;
  const radius = Math.max(
    ...corners.map(
      ({ point, reach }) => Math.hypot(...subtract(point, middle)) + reach,
    ),
  );
  return { center: middle, radius };
}
