import {
  barrier,
  bench,
  catStatue,
  column,
  crates,
  desk,
  discusThrower,
  harp,
  nest,
  openSarcophagus,
  orbBearer,
  painting,
  pterosaur,
  piano,
  planets,
  rocket,
  sarcophagus,
  shelves,
  thinker,
  tyrannosaurus,
} from "./exhibits";
import {
  ball,
  block,
  dot,
  getBounds,
  getDistance,
  hitSolid,
  place,
  type Solid,
  type Vec3,
} from "./solids";
import type { Clip } from "./sound";

// One square meter per character. S is the start and E the exit.
const PLAN = [
  "##############################################",
  "#........#,,,,,,,,,,,,,,,,,,,,,,,#...........#",
  "#........#,,,,,,,,,,,,,,,,,,,,,,,#...........#",
  "#........:,,,,,,,,,,,,,,,,,,,,,,,:...........#",
  "#.S......:,,,,,,,,,,,,,,,,,,,,,,,:...........#",
  "#........#,,,,,,,,,,,,,,,,,,,,,,,#...........#",
  "#........#,,,,,,,,,,,,,,,,,,,,,,,#...........#",
  "#........#,,,,,,,,,,,,,,,,,,,,,,,#...........#",
  "####::########::#########::############::#####",
  "#........#..........#.............#..........#",
  "#........#..........#.............#..........#",
  "#........:..........#.............:..........#",
  "#........:..........:.............:..........#",
  "#........#..........:.............#..........#",
  "#........#..........#.............#..........#",
  "#........#..........#.............#..........#",
  "######::########::#######::###########::######",
  "#............#..................#............#",
  "#............#..................#............#",
  "#............:..................:............#",
  "#............:..................:...........E#",
  "#............#..................#............#",
  "#............#..................#............#",
  "##############################################",
];

export const WIDTH = PLAN[0].length;
export const DEPTH = PLAN.length;

const CEILINGS: Record<string, number> = { "#": 0, ":": 2.4, ",": 7 };
const NORMAL_CEILING = 3.4;
const getCeiling = (column: number, row: number) =>
  CEILINGS[PLAN[row]?.[column] ?? "#"] ?? NORMAL_CEILING;
const isWall = (column: number, row: number) => getCeiling(column, row) === 0;

/** Two triangles for every meter of wall, up to the highest ceiling. */
export function getWalls() {
  const top = Math.max(...Object.values(CEILINGS));
  const corners: number[] = [];
  const addWall = (x: number, y: number, toX: number, toY: number, z: number) =>
    corners.push(
      ...[
        [x, y, z],
        [toX, toY, z],
        [x, y, top],
        [x, y, top],
        [toX, toY, z],
        [toX, toY, top],
      ].flat(),
    );
  for (let row = 1; row < DEPTH; row++) {
    for (let column = 1; column < WIDTH; column++) {
      const here = getCeiling(column, row);
      const west = getCeiling(column - 1, row);
      const north = getCeiling(column, row - 1);
      // Doorways only have a wall above them.
      if (here !== west)
        addWall(column, row, column, row + 1, Math.min(here, west));
      if (here !== north)
        addWall(column, row, column + 1, row, Math.min(here, north));
    }
  }
  return new Float32Array(corners);
}

const find = (mark: string) => {
  const row = PLAN.findIndex((line) => line.includes(mark));
  return { x: PLAN[row].indexOf(mark) + 0.5, y: row + 0.5 };
};

export const START = find("S");
export const EXIT = find("E");
/** Each one has taken the place of something on show. */
export const BEACONS = [
  // An egg in the nest, under the jaws of the tyrannosaurus.
  { x: 17.25, y: 4.5, z: 0.3, radius: 0.17 },
  // In a statue's hands, held out to whoever comes in.
  { x: 42.25, y: 2.92, z: 1.64, radius: 0.18 },
  // The sun, with the planets around it.
  { x: 27, y: 12.4, z: 1.9, radius: 0.5 },
  // Whatever was in the sarcophagus that's still in storage.
  { x: 2.2, y: 20.75, z: 0.34, radius: 0.17 },
];

export type Surface =
  | { kind: "wall" | "floor" | "ceiling" | "exhibit" | "exit" }
  | { kind: "beacon"; index: number };

type Exhibit = {
  surface: Surface;
  solids: Solid[];
  bounds: { center: Vec3; radius: number };
  /** What it sounds like to walk into. */
  touch?: Clip;
};

const install = (
  solids: Solid[],
  x: number,
  y: number,
  turn = 0,
  z = 0,
  surface: Surface = { kind: "exhibit" },
): Exhibit => {
  const placed = solids.map((solid) => place(solid, [x, y, z], turn));
  return { surface, solids: placed, bounds: getBounds(placed) };
};

const exitDoor = (): Solid[] => [
  block([0, -0.65, 1.1], [0.2, 0.14, 2.2]),
  block([0, 0.65, 1.1], [0.2, 0.14, 2.2]),
  block([0, 0, 2.27], [0.2, 1.44, 0.14]),
  block([0, 0, 2.62], [0.12, 0.8, 0.34]),
];

const QUARTER = Math.PI / 2;

const EXHIBITS: Exhibit[] = [
  // Lobby
  install(desk(), 5.6, 6.6, QUARTER),
  install(bench(), 3.4, 1.5),
  install(bench(), 7, 1.5),

  // Hall of giants
  install(tyrannosaurus(), 20.6, 4.4, Math.PI - 0.12),
  install(nest(), 17.25, 4.5),
  install(pterosaur(), 29.2, 4.4, Math.PI - 0.5, 4.3),
  install(
    barrier([
      [14.4, 2.2],
      [17.6, 1.9],
      [20.8, 1.9],
      [24, 1.9],
      [27, 2.2],
    ]),
    0,
    0,
  ),
  install(
    barrier([
      [14.4, 6.8],
      [17.6, 7],
      [20.8, 7],
      [24, 7],
      [27, 6.8],
    ]),
    0,
    0,
  ),

  // Sculptures
  install(discusThrower(), 37, 2.7, 1.2),
  install(orbBearer(), 42.6, 2.6, 2.4),
  install(thinker(), 36.8, 6.5, -0.7),
  install(bench(), 40, 4.6, QUARTER),

  // Paintings
  install(painting(1.6, 1.2), 2.4, 9.05),
  install(painting(1.2, 1.6), 7.5, 9.05),
  install(painting(1.9, 1.3), 1.05, 11.8, QUARTER),
  install(painting(1.2, 1.2), 8.95, 14.4, QUARTER),
  install(painting(1.3, 1.6), 3, 15.95),
  install(bench(), 5, 12.4),

  // Music
  { ...install(piano(), 14.6, 12.2, 0.4), touch: "piano" },
  { ...install(harp(), 18, 14.4, -2.2), touch: "harp" },
  install(bench(), 11.8, 14.9),

  // Space
  install(planets(), 27, 12.4),
  install(rocket(), 32.2, 10.6, 0.4),

  // Egypt
  install(sarcophagus(), 38.4, 10.7),
  install(sarcophagus(), 38.4, 14.3),
  install(catStatue(), 43.6, 10.6, 2.4),
  install(column(NORMAL_CEILING), 35.8, 9.8),
  install(column(NORMAL_CEILING), 35.8, 15.1),

  // Storage
  { ...install(shelves(), 4, 17.7), touch: "debris" },
  { ...install(shelves(), 9.6, 17.7), touch: "debris" },
  install(openSarcophagus(), 2.2, 20.2, QUARTER),
  install(crates(), 5.2, 21.4, 0.5),
  install(crates(), 10.6, 21.2, 2),

  // Long hall
  ...[16.5, 19.7, 22.9, 26.1, 29.3].flatMap((x) =>
    [18.6, 21.4].map((y) => install(column(NORMAL_CEILING), x, y)),
  ),

  // Way out
  install(bench(), 42, 17.7),
  install(
    barrier([
      [36.5, 21.6],
      [39, 21.6],
      [41.5, 21.6],
    ]),
    0,
    0,
  ),
  install(exitDoor(), 44.88, EXIT.y, 0, 0, { kind: "exit" }),

  ...BEACONS.map(({ x, y, z, radius }, index) =>
    install([ball([0, 0, 0], radius)], x, y, 0, z, { kind: "beacon", index }),
  ),
];

export type Hit = { distance: number; normal: Vec3; surface: Surface };

/** Follows a ray from square to square until it meets the building itself. */
function castAtBuilding(
  [x, y, z]: Vec3,
  [dx, dy, dz]: Vec3,
  range: number,
): Hit | null {
  let column = Math.floor(x);
  let row = Math.floor(y);
  const perColumn = Math.abs(1 / dx);
  const perRow = Math.abs(1 / dy);
  let nextColumn = (dx > 0 ? column + 1 - x : x - column) * perColumn;
  let nextRow = (dy > 0 ? row + 1 - y : y - row) * perRow;
  let entered = 0;

  while (entered < range) {
    const leaves = Math.min(nextColumn, nextRow);
    const target = dz > 0 ? getCeiling(column, row) : 0;
    const toTarget = dz === 0 ? Infinity : (target - z) / dz;
    if (toTarget <= leaves) {
      return {
        distance: toTarget,
        normal: [0, 0, -Math.sign(dz)],
        surface: { kind: dz > 0 ? "ceiling" : "floor" },
      };
    }

    const isEastWest = nextColumn < nextRow;
    if (isEastWest) {
      column += Math.sign(dx);
      nextColumn += perColumn;
    } else {
      row += Math.sign(dy);
      nextRow += perRow;
    }
    entered = leaves;
    // Also stops at the wall above a doorway or below a higher ceiling.
    if (z + dz * leaves > getCeiling(column, row) || isWall(column, row)) {
      return {
        distance: leaves,
        normal: isEastWest ? [-Math.sign(dx), 0, 0] : [0, -Math.sign(dy), 0],
        surface: { kind: "wall" },
      };
    }
  }
  return null;
}

/** Finds the first thing a ray meets. The direction has to have a length of 1. */
export function cast(origin: Vec3, direction: Vec3, range: number) {
  let nearest = castAtBuilding(origin, direction, range);

  for (const { surface, solids, bounds } of EXHIBITS) {
    const { center, radius } = bounds;
    const offset: Vec3 = [
      center[0] - origin[0],
      center[1] - origin[1],
      center[2] - origin[2],
    ];
    const toCenter = dot(offset, direction);
    const missedBy = dot(offset, offset) - toCenter ** 2;
    if (missedBy > radius ** 2) continue;
    if (toCenter + radius < 0) continue;
    if (toCenter - radius > (nearest?.distance ?? range)) continue;

    for (const solid of solids) {
      const hit = hitSolid(solid, origin, direction);
      if (hit && hit.distance < (nearest?.distance ?? range)) {
        nearest = { ...hit, surface };
      }
    }
  }
  return nearest;
}

const BODY_RADIUS = 0.27;
const BODY_HEIGHTS = [0.3, 0.9, 1.5];

/** Finds what a person standing here would be bumping into. */
export function findObstacle(x: number, y: number): "wall" | Exhibit | null {
  for (const column of [
    Math.floor(x - BODY_RADIUS),
    Math.floor(x + BODY_RADIUS),
  ]) {
    for (const row of [
      Math.floor(y - BODY_RADIUS),
      Math.floor(y + BODY_RADIUS),
    ]) {
      if (isWall(column, row)) return "wall";
    }
  }
  const exhibit = EXHIBITS.find(
    ({ solids, bounds: { center, radius }, surface }) => {
      // Beacons are picked up by walking up to them.
      if (surface.kind === "beacon") return false;
      const gap = Math.hypot(center[0] - x, center[1] - y);
      return (
        gap < radius + BODY_RADIUS &&
        solids.some((solid) =>
          BODY_HEIGHTS.some((z) => getDistance(solid, [x, y, z]) < BODY_RADIUS),
        )
      );
    },
  );
  return exhibit ?? null;
}

export const isBlocked = (x: number, y: number) => findObstacle(x, y) !== null;

/** Counts how many steps every square of the building is away from a point. */
export function measureSteps(x: number, y: number) {
  const steps = PLAN.map((row) => Array.from(row, () => Infinity));
  const queue = [[Math.floor(x), Math.floor(y)]];
  steps[queue[0][1]][queue[0][0]] = 0;
  for (const [column, row] of queue) {
    for (const [nextColumn, nextRow] of [
      [column + 1, row],
      [column - 1, row],
      [column, row + 1],
      [column, row - 1],
    ]) {
      if (isWall(nextColumn, nextRow)) continue;
      if (steps[nextRow][nextColumn] < Infinity) continue;
      steps[nextRow][nextColumn] = steps[row][column] + 1;
      queue.push([nextColumn, nextRow]);
    }
  }
  return steps;
}
