export type Vec3 = [x: number, y: number, z: number];
/** Three rows. */
export type Mat3 = [Vec3, Vec3, Vec3];

export const dot = (a: Vec3, b: Vec3) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export function normalize(v: Vec3): Vec3 {
  const length = Math.hypot(...v);
  return [v[0] / length, v[1] / length, v[2] / length];
}

export function multiply(a: Mat3, b: Mat3): Mat3 {
  const columns = [0, 1, 2].map((i): Vec3 => [b[0][i], b[1][i], b[2][i]]);
  return a.map((row) => columns.map((column) => dot(row, column))) as Mat3;
}

/** Turns the front toward something, with the top up. */
export function lookAt(from: Vec3, to: Vec3, up: Vec3): Mat3 {
  const z = normalize([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
  const x = normalize(cross(up, z));
  const y = cross(z, x);
  return [0, 1, 2].map((i): Vec3 => [x[i], y[i], z[i]]) as Mat3;
}

/** The turn around an axis, which has to have a length of 1. */
export function rotate([x, y, z]: Vec3, angle: number): Mat3 {
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  const t = 1 - c;
  return [
    [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
    [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
    [t * x * z - s * y, t * y * z + s * x, t * z * z + c],
  ];
}
