import { DEPTH, isBlocked, START, WIDTH } from "./museum";

type Point = { x: number; y: number };

/** Fine enough to fit between the exhibits. */
const NODES_PER_METER = 4;
const COLUMNS = WIDTH * NODES_PER_METER;
const ROWS = DEPTH * NODES_PER_METER;
/** How far to look for floor next to something that's in the way, in nodes. */
const NEARBY = 4;

const getNode = (x: number, y: number) =>
  Math.round(y * NODES_PER_METER) * COLUMNS + Math.round(x * NODES_PER_METER);
const getPoint = (node: number): Point => ({
  x: (node % COLUMNS) / NODES_PER_METER,
  y: Math.floor(node / COLUMNS) / NODES_PER_METER,
});
// The building has walls all around, so these never leave the grid.
const getNeighbors = (node: number) => [
  node + 1,
  node - 1,
  node + COLUMNS,
  node - COLUMNS,
];

function measureFrom(start: number, isOpen: (node: number) => boolean) {
  const steps = new Float32Array(COLUMNS * ROWS).fill(Infinity);
  steps[start] = 0;
  const queue = [start];
  for (const node of queue) {
    for (const next of getNeighbors(node)) {
      if (steps[next] < Infinity || !isOpen(next)) continue;
      steps[next] = steps[node] + 1;
      queue.push(next);
    }
  }
  return steps;
}

let floor: Float32Array | null = null;
/** Everywhere a person can walk to. Only worked out once, since it's slow. */
const isFloor = (node: number) => {
  floor ??= measureFrom(getNode(START.x, START.y), (next) => {
    const { x, y } = getPoint(next);
    return !isBlocked(x, y);
  });
  return floor[node] < Infinity;
};

function findFloor({ x, y }: Point) {
  const middle = getNode(x, y);
  if (isFloor(middle)) return middle;
  let best = { node: middle, gap: Infinity };
  for (let row = -NEARBY; row <= NEARBY; row++) {
    for (let column = -NEARBY; column <= NEARBY; column++) {
      const node = middle + row * COLUMNS + column;
      if (!isFloor(node)) continue;
      const point = getPoint(node);
      const gap = Math.hypot(point.x - x, point.y - y);
      if (gap < best.gap) best = { node, gap };
    }
  }
  return best.node;
}

/** Checks if there's nothing to walk around on the way. */
function isClear(from: Point, to: Point) {
  const x = to.x - from.x;
  const y = to.y - from.y;
  const count = Math.ceil(Math.hypot(x, y) * NODES_PER_METER * 2);
  for (let i = 1; i <= count; i++) {
    const share = i / count;
    if (!isFloor(getNode(from.x + x * share, from.y + y * share))) return false;
  }
  return true;
}

/** The ways to one place, from everywhere in the building. */
export class Route {
  private steps: Float32Array;

  constructor(private goal: Point) {
    this.steps = measureFrom(findFloor(goal), isFloor);
  }

  /** Every place that's at least this many meters of walking away. */
  getFarPlaces(distance: number) {
    return Array.from(this.steps.keys())
      .filter(
        (node) =>
          this.steps[node] >= distance * NODES_PER_METER &&
          this.steps[node] < Infinity,
      )
      .map(getPoint);
  }

  /** The furthest place along the way that can be walked to in a line. */
  getNext(from: Point): Point {
    if (isClear(from, this.goal)) return this.goal;
    let node = findFloor(from);
    let next = getPoint(node);
    while (this.steps[node] > 0) {
      node = getNeighbors(node).reduce((a, b) =>
        this.steps[b] < this.steps[a] ? b : a,
      );
      const point = getPoint(node);
      if (!isClear(from, point)) break;
      next = point;
    }
    return next;
  }
}
