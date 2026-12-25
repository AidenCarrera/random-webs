import { cross, dot, normalize, type Mat3, type Vec3 } from "./vectors";

/** All in ball radiuses. The flat window is this far below the middle. */
export const WINDOW_Z = -0.8352;
/** From the middle of the die to its sides. */
export const DIE_RADIUS = 0.62;
const GAP = 0.012;
/** Where the middle of the die is with a side flat against the window. */
export const AT_WINDOW = WINDOW_Z + GAP + DIE_RADIUS;

const GOLDEN = (1 + Math.sqrt(5)) / 2;

const CORNERS: Vec3[] = [
  [-1, GOLDEN, 0],
  [1, GOLDEN, 0],
  [-1, -GOLDEN, 0],
  [1, -GOLDEN, 0],
  [0, -1, GOLDEN],
  [0, 1, GOLDEN],
  [0, -1, -GOLDEN],
  [0, 1, -GOLDEN],
  [GOLDEN, 0, -1],
  [GOLDEN, 0, 1],
  [-GOLDEN, 0, -1],
  [-GOLDEN, 0, 1],
];

// prettier-ignore
const TRIANGLES = [
  [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
  [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
  [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
];

/** The sides of the die, with one corner of each pointing down. */
export const SIDES = TRIANGLES.map((corners) => {
  const [a, b, c] = corners.map((index) => CORNERS[index]);
  const center = a.map((part, i) => (part + b[i] + c[i]) / 3) as Vec3;
  const normal = normalize(center);
  const up = normalize(center.map((part, i) => part - a[i]) as Vec3);
  return { normal, up, right: cross(up, normal) };
});

const CORNER_SCALE = (DIE_RADIUS * Math.sqrt(3)) / GOLDEN ** 2;

/** Keeps the die's lowest corner from going through the window. */
export function keepBehindWindow(z: number, dieTurn: Mat3) {
  const lowest = Math.min(...CORNERS.map((corner) => dot(dieTurn[2], corner)));
  return Math.max(z, WINDOW_Z + GAP - lowest * CORNER_SCALE);
}

const TOP = 0.4;
const BOTTOM = -0.78;
const SIDE_MARGIN = 0.1;
const LINE_HEIGHT = 1.06;

export type FittedText = {
  size: number;
  lines: { text: string; y: number }[];
};

/**
 * Breaks a text into lines that fit a triangle standing on its corner, as big
 * as they'll go. The triangle's middle is at 0, and its corners are 1 away.
 */
export function fitText(
  text: string,
  /** The width of a text that is 1 high. */
  measure: (text: string) => number,
): FittedText {
  const words = text.toUpperCase().split(" ");

  for (let size = 0.36; size > 0.08; size -= 0.01) {
    const lines: FittedText["lines"] = [];
    let rest = words;
    let y = TOP;
    while (rest.length > 0) {
      y -= size * LINE_HEIGHT;
      const room = (2 * (y + 1)) / Math.sqrt(3) - 2 * SIDE_MARGIN;
      let count = rest.length;
      while (
        count > 0 &&
        measure(rest.slice(0, count).join(" ")) * size > room
      ) {
        count--;
      }
      if (count === 0) break;
      lines.push({ text: rest.slice(0, count).join(" "), y });
      rest = rest.slice(count);
    }
    if (rest.length === 0 && y > BOTTOM) return { size, lines };
  }
  throw new Error(`"${text}" doesn't fit on the die.`);
}
