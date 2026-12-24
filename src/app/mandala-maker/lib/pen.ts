import type { Point, Stroke, Style } from "./strokes";

export type PenInput = {
  x: number;
  y: number;
  time: number;
  /** Only pens that can sense it report one. */
  pressure: number | null;
};

const MIN_STEP = 2;
/** Pixels per millisecond at which ink is at its thinnest. */
const FAST = 3;
const INK_RANGE = { thin: 0.3, thick: 2 };

function getInkWidth(size: number, speed: number, pressure: number | null) {
  const { thin, thick } = INK_RANGE;
  const flow = pressure ?? 1 - Math.min(1, speed / FAST);
  return size * (thin + (thick - thin) * flow);
}

/** Turns pointer movement into the points of a stroke. */
export class Pen {
  readonly stroke: Stroke;
  private lastTime: number;

  constructor(style: Style, input: PenInput, distance: number) {
    const { brush, size } = style;
    const width =
      brush === "Ink" ? getInkWidth(size, FAST / 2, input.pressure) : size;
    this.stroke = {
      ...style,
      points: [{ x: input.x, y: input.y, width, distance }],
    };
    this.lastTime = input.time;
  }

  get lastPoint(): Point {
    return this.stroke.points.at(-1)!;
  }

  /** Returns whether the pointer moved far enough to add a point. */
  moveTo({ x, y, time, pressure }: PenInput) {
    const { brush, size, points } = this.stroke;
    const last = this.lastPoint;
    const length = Math.hypot(x - last.x, y - last.y);
    if (length < (brush === "Dots" ? size * 1.8 + 3 : MIN_STEP)) return false;

    let width = size;
    if (brush === "Ink") {
      const speed = length / Math.max(1, time - this.lastTime);
      const target = getInkWidth(size, speed, pressure);
      width = last.width + (target - last.width) * 0.3;
    }
    points.push({ x, y, width, distance: last.distance + length });
    this.lastTime = time;
    return true;
  }
}
