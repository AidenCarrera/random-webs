const CELL = 8;
/** How far from a wall boids start to turn away. */
export const WALL_REACH = 34;
/** A little more than the eraser cursor, as walls have round ends. */
const ERASER_REACH = 20;

type Point = { x: number; y: number };
export type Segment = [from: Point, to: Point];

function getNearest({ x, y }: Point, [from, to]: Segment): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = dx * dx + dy * dy;
  const along = ((x - from.x) * dx + (y - from.y) * dy) / (length || 1);
  const place = Math.min(1, Math.max(0, along));
  return { x: from.x + dx * place, y: from.y + dy * place };
}

/** What's left of a wall outside a circle: up to two pieces. */
function cut(segment: Segment, center: Point, radius: number): Segment[] {
  const [from, to] = segment;
  const nearest = getNearest(center, segment);
  const distance = Math.hypot(center.x - nearest.x, center.y - nearest.y);
  if (distance >= radius) return [segment];

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return [];
  // Where the wall's line enters and leaves the circle.
  const middle = ((center.x - from.x) * dx + (center.y - from.y) * dy) / length;
  const offset = ((center.x - from.x) * dy - (center.y - from.y) * dx) / length;
  const half = Math.sqrt(radius ** 2 - offset ** 2);
  const at = (along: number): Point => ({
    x: from.x + (dx * along) / length,
    y: from.y + (dy * along) / length,
  });
  const pieces: Segment[] = [];
  if (middle - half > 0) pieces.push([from, at(middle - half)]);
  if (middle + half < length) pieces.push([at(middle + half), to]);
  return pieces;
}

/** Drawn walls, with a map of which way leads away from them. */
export class Walls {
  segments: Segment[] = [];
  private columns = 0;
  private rows = 0;
  /** How close the nearest wall is, from 0 out of reach to 1 on top of it. */
  private closeness = new Float32Array(0);
  private awayX = new Float32Array(0);
  private awayY = new Float32Array(0);

  add(segment: Segment) {
    this.segments.push(segment);
    this.map(segment);
  }

  /** Rubs out whatever is under a stroke of the eraser. */
  erase([from, to]: Segment) {
    const before = this.segments;
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const stops = Math.ceil(length / (ERASER_REACH / 2)) || 1;
    for (let stop = 0; stop <= stops; stop++) {
      const center = {
        x: from.x + ((to.x - from.x) * stop) / stops,
        y: from.y + ((to.y - from.y) * stop) / stops,
      };
      this.segments = this.segments.flatMap((segment) =>
        cut(segment, center, ERASER_REACH),
      );
    }
    const isSame =
      this.segments.length === before.length &&
      this.segments.every((segment, i) => segment === before[i]);
    if (isSame) return;
    this.closeness.fill(0);
    this.segments.forEach((segment) => this.map(segment));
  }

  clear() {
    this.segments = [];
    this.closeness.fill(0);
  }

  resize(width: number, height: number, scaleX: number, scaleY: number) {
    this.columns = Math.ceil(width / CELL) + 1;
    this.rows = Math.ceil(height / CELL) + 1;
    const size = this.columns * this.rows;
    this.closeness = new Float32Array(size);
    this.awayX = new Float32Array(size);
    this.awayY = new Float32Array(size);
    this.segments = this.segments.map((segment) => {
      const [from, to] = segment.map(({ x, y }) => ({
        x: x * scaleX,
        y: y * scaleY,
      }));
      return [from, to];
    });
    this.segments.forEach((segment) => this.map(segment));
  }

  /** The nearest wall to a spot, if there is one in reach. */
  find(x: number, y: number) {
    if (this.segments.length === 0) return null;
    const column = Math.round(x / CELL);
    const row = Math.round(y / CELL);
    if (column < 0 || row < 0) return null;
    if (column >= this.columns || row >= this.rows) return null;
    const index = row * this.columns + column;
    const closeness = this.closeness[index];
    if (closeness === 0) return null;
    return { closeness, awayX: this.awayX[index], awayY: this.awayY[index] };
  }

  private map(segment: Segment) {
    const [from, to] = segment;
    const toCell = (value: number) => Math.round(value / CELL);
    const left = Math.max(0, toCell(Math.min(from.x, to.x) - WALL_REACH));
    const right = Math.min(
      this.columns - 1,
      toCell(Math.max(from.x, to.x) + WALL_REACH),
    );
    const top = Math.max(0, toCell(Math.min(from.y, to.y) - WALL_REACH));
    const bottom = Math.min(
      this.rows - 1,
      toCell(Math.max(from.y, to.y) + WALL_REACH),
    );
    for (let row = top; row <= bottom; row++) {
      for (let column = left; column <= right; column++) {
        const point = { x: column * CELL, y: row * CELL };
        const nearest = getNearest(point, segment);
        const dx = point.x - nearest.x;
        const dy = point.y - nearest.y;
        const distance = Math.hypot(dx, dy);
        const closeness = 1 - distance / WALL_REACH;
        const index = row * this.columns + column;
        if (closeness <= this.closeness[index]) continue;
        this.closeness[index] = closeness;
        this.awayX[index] = distance > 0 ? dx / distance : 0;
        this.awayY[index] = distance > 0 ? dy / distance : -1;
      }
    }
  }
}
