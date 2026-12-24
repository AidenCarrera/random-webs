import type { Shape } from "./settings";

const FULL_TURN = Math.PI * 2;
const STEPS_PER_TURN = 90;

/** How far each shape reaches at an angle, the same way the shader bends it. */
const REACH: Record<Shape, (angle: number) => number> = {
  Circle: () => 1,
  Square: (angle) =>
    (Math.abs(Math.sin(angle)) ** 5 + Math.abs(Math.cos(angle)) ** 5) ** -0.2,
  Star: (angle) => {
    const point = Math.abs((((angle * 5) / FULL_TURN) % 1) - 0.5) * 2;
    return 1 / (1.45 - 0.6 * point);
  },
  Flower: (angle) => 1 / (1 - 0.16 * Math.cos(angle * 6)),
};

/** Draws an SVG path clockwise from the top, around the origin. */
function trace(turns: number, getRadius: (angle: number) => number) {
  const steps = turns * STEPS_PER_TURN;
  const points = Array.from({ length: steps + 1 }, (_, step) => {
    const angle = (step / STEPS_PER_TURN) * FULL_TURN;
    const radius = getRadius(angle);
    const x = Math.sin(angle) * radius;
    const y = -Math.cos(angle) * radius;
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  });
  return `M${points.join("L")}`;
}

export const traceShape = (shape: Shape, size: number) =>
  `${trace(1, (angle) => REACH[shape](angle) * size)}Z`;

export const traceSpiral = (turns: number, gap: number) =>
  trace(turns, (angle) => (angle / FULL_TURN) * gap);
