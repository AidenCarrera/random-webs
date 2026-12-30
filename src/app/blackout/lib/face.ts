import { normalize } from "./cloud";
import { dot, type Vec3 } from "./solids";

/** Half its size, in meters. */
const HALF = { width: 0.088, height: 0.175 };
/** From the visitor's chest, where the scanner is: ahead, across, and up. */
const LIGHT = normalize([0.62, -0.42, -0.66]);
const LEAN = 0.24;

/** Bumps and hollows, with how far they stick out. */
type Feature = {
  across: number;
  up: number;
  width: number;
  height: number;
  depth: number;
};
const pair = ({ across, ...rest }: Feature): Feature[] => [
  { across, ...rest },
  // Not quite the same on both sides.
  { across: -across * 1.08, ...rest, up: rest.up - 0.006 },
];
const FEATURES: Feature[] = [
  // Brows, cheekbones, and a nose that's mostly gone
  ...pair({
    across: 0.034,
    up: 0.062,
    width: 0.024,
    height: 0.01,
    depth: 0.014,
  }),
  ...pair({
    across: 0.056,
    up: -0.004,
    width: 0.014,
    height: 0.012,
    depth: 0.014,
  }),
  { across: 0, up: 0.02, width: 0.007, height: 0.022, depth: 0.014 },
  { across: 0.001, up: -0.018, width: 0.009, height: 0.009, depth: -0.022 },
  // Eye sockets and cheeks
  ...pair({
    across: 0.034,
    up: 0.032,
    width: 0.014,
    height: 0.013,
    depth: -0.055,
  }),
  ...pair({
    across: 0.05,
    up: -0.06,
    width: 0.013,
    height: 0.03,
    depth: -0.022,
  }),
];

const bump = (x: number, y: number) => Math.exp(-(x * x + y * y));

/** How far a spot on the face is ahead of the middle of the head. */
function getDepth(across: number, up: number, jaw: number) {
  // A tall skull that gets narrower toward the chin.
  const narrowing = up > 0 ? 1 : 1 - 0.5 * (up / HALF.height) ** 2;
  const rim =
    (across / (HALF.width * narrowing)) ** 2 +
    (up > 0 ? (up / HALF.height) ** 2 : (up / HALF.height) ** 6);
  if (rim >= 1) return null;

  let depth = 0.1 * Math.sqrt(1 - rim);
  for (const feature of FEATURES) {
    depth +=
      feature.depth *
      bump(
        (across - feature.across) / feature.width,
        (up - feature.up) / feature.height,
      );
  }
  // The mouth only opens downward.
  const mouth = bump(
    (across - 0.004) / 0.024,
    (up + 0.062 + 0.036 * jaw) / (0.006 + 0.034 * jaw),
  );
  const teeth =
    Math.abs(Math.sin(across * 330)) *
    bump(across / 0.02, (up + 0.052 + 0.006 * jaw) / 0.007);
  return depth - 0.075 * mouth + 0.045 * teeth * jaw;
}

/** A random spot on it, from the middle of the head, and how bright it is. */
export function pickFacePoint(jaw: number) {
  const across = (Math.random() * 2 - 1) * HALF.width;
  const up = (Math.random() * 2 - 1) * HALF.height;
  const depth = getDepth(across, up, jaw);
  if (depth === null) return null;

  const step = 0.002;
  const aside = getDepth(across + step, up, jaw) ?? depth;
  const above = getDepth(across, up + step, jaw) ?? depth;
  const normal = normalize([1, (depth - aside) / step, (depth - above) / step]);
  // No light gets to the bottom of the holes, or around the sides.
  const hollow = Math.min(1, Math.max(0, (depth - 0.012) / 0.05));
  const shade = Math.max(0, dot(normal, LIGHT)) ** 1.4 * hollow ** 2;

  const point: Vec3 = [
    depth,
    across * Math.cos(LEAN) - up * Math.sin(LEAN),
    across * Math.sin(LEAN) + up * Math.cos(LEAN),
  ];
  return { point, shade };
}
