import { useId } from "react";
import { Euler, Vector3 } from "three";

import type { Shape } from "../lib/shapes";
import styles from "../styles.module.css";

const CUBE_COUNT = 125;
const SIZE = 0.42;
// Seen from the front, these would be a square, a line, and an ellipse.
const SEEN_FROM_A_CORNER = ["Block", "Tide", "Galaxy"];
const CORNER = new Euler(0.5, 0.5, 0);

const LETTER = [".###.", "#...#", "#####", "#...#", "#...#"];

const drawCube = (x: number, y: number, size: number) =>
  `M${(x - size / 2).toFixed(1)} ${(y - size / 2).toFixed(1)}h${size}v${size}h-${size}z`;

/** Draws the shape the way the cubes would, only with a lot fewer of them. */
export function traceShape({ name, place }: Shape) {
  const position = new Vector3();
  return Array.from({ length: CUBE_COUNT }, (_, index) => {
    place(index, CUBE_COUNT, 0, position);
    if (SEEN_FROM_A_CORNER.includes(name)) position.applyEuler(CORNER);
    return drawCube(position.x, -position.y, SIZE);
  }).join("");
}

export const traceLetter = () =>
  LETTER.flatMap((row, y) =>
    [...row].map((cell, x) =>
      cell === "#" ? drawCube(x * 1.1 - 2.2, y * 1.1 - 2.2, 0.8) : "",
    ),
  ).join("");

type ShapeIconProps = {
  path: string;
  colors: readonly [string, string];
};

export function ShapeIcon({ path, colors }: ShapeIconProps) {
  const id = useId();
  return (
    <svg aria-hidden="true" viewBox="-3.6 -3.6 7.2 7.2" className={styles.icon}>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor={colors[0]} />
        <stop offset="1" stopColor={colors[1]} />
      </linearGradient>
      <path d={path} fill={`url(#${id})`} />
    </svg>
  );
}
