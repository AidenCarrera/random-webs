import { fromNumber, multiply, toNumber } from "./fixed";

/** A spot on the complex plane. */
export type Place = { x: bigint; y: bigint };

export const createPlace = (x: number, y: number): Place => ({
  x: fromNumber(x),
  y: fromNumber(y),
});

const ORIGIN = createPlace(0, 0);

/** Squared, and far past the point of no return, which makes colors smooth. */
export const ESCAPE_RADIUS_SQUARED = 65536;

/** Follows z² + c in full precision until it escapes. */
function trace(start: Place, seed: Place, maxSteps: number) {
  const points: number[] = [];
  let { x, y } = start;
  for (let step = 0; step <= maxSteps; step++) {
    const [re, im] = [toNumber(x), toNumber(y)];
    points.push(re, im);
    if (re * re + im * im > ESCAPE_RADIUS_SQUARED) break;
    const next = multiply(x, x) - multiply(y, y) + seed.x;
    y = 2n * multiply(x, y) + seed.y;
    x = next;
  }
  return points;
}

/**
 * One exact path that every pixel nearby is measured from. The differences are
 * so small that ordinary floats can follow them, at any depth.
 */
export type Orbit = {
  origin: Place;
  points: Float32Array;
  /** Where the path from zero begins, which pixels that stray switch to. */
  zeroAt: number;
};

/** Without a seed the plane is the Mandelbrot set, and otherwise a Julia set. */
export function createOrbit(
  origin: Place,
  seed: Place | null,
  maxSteps: number,
): Orbit {
  const path = seed
    ? trace(origin, seed, maxSteps)
    : trace(ORIGIN, origin, maxSteps);
  if (!seed) return { origin, points: new Float32Array(path), zeroAt: 0 };
  return {
    origin,
    points: new Float32Array([...path, ...trace(ORIGIN, seed, maxSteps)]),
    zeroAt: path.length / 2,
  };
}

/** How small a difference has to be, next to the path, to grow in proportion. */
const TINY = 1e-5;

/**
 * At first every difference just gets multiplied by the same number. This
 * finds how many steps that lasts, so the shader can skip them.
 */
export function getHeadStart({ points, zeroAt }: Orbit, reach: number) {
  const isJulia = zeroAt > 0;
  // The shader still needs a step to take after this.
  const maxSteps = (zeroAt || points.length / 2) - 2;
  let growth = isJulia ? { x: 1, y: 0 } : { x: 0, y: 0 };
  let steps = 0;
  while (steps < maxSteps) {
    const x = 2 * points[2 * steps];
    const y = 2 * points[2 * steps + 1];
    const next = {
      x: x * growth.x - y * growth.y + (isJulia ? 0 : 1),
      y: x * growth.y + y * growth.x,
    };
    const size = Math.hypot(points[2 * steps + 2], points[2 * steps + 3]);
    if (Math.hypot(next.x, next.y) * reach >= size * TINY) break;
    growth = next;
    steps++;
  }
  return { steps, growth };
}

/** From 0 for a spot that escapes at once to 1 for one that never does. */
export function getDepth(place: Place, seed: Place | null, maxSteps: number) {
  const { points, zeroAt } = createOrbit(place, seed, maxSteps);
  return ((zeroAt || points.length / 2) - 1) / maxSteps;
}

/**
 * Counts the steps until a point near the orbit escapes. The shader does the
 * same for every pixel.
 */
export function countSteps(
  { points, zeroAt }: Orbit,
  offset: { x: number; y: number },
  isJulia: boolean,
  maxSteps: number,
) {
  let { x: dx, y: dy } = isJulia ? offset : { x: 0, y: 0 };
  const [cx, cy] = isJulia ? [0, 0] : [offset.x, offset.y];
  let index = 0;
  let last = (zeroAt || points.length / 2) - 1;

  for (let step = 1; step <= maxSteps; step++) {
    const x = 2 * points[2 * index] + dx;
    const y = 2 * points[2 * index + 1] + dy;
    [dx, dy] = [x * dx - y * dy + cx, x * dy + y * dx + cy];
    index++;

    const re = points[2 * index] + dx;
    const im = points[2 * index + 1] + dy;
    const size = re * re + im * im;
    if (size > ESCAPE_RADIUS_SQUARED) return step;
    // Closer to zero than to the orbit, so follow the path from zero instead.
    if (size < dx * dx + dy * dy || index === last) {
      [dx, dy] = [re, im];
      index = zeroAt;
      last = points.length / 2 - 1;
    }
  }
  return maxSteps;
}
