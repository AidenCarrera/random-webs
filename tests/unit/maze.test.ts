import { describe, expect, test } from "vitest";

import {
  createMaze,
  DIRECTIONS,
  E,
  generateMaze,
  neighbor,
  passage,
  solveMaze,
  W,
  type Algorithm,
  type Maze,
  type Solver,
} from "../../src/app/maze-generator/lib/maze";
import { seedRandom } from "./seeded-random";

const COLS = 13;
const ROWS = 9;
const LAST = COLS * ROWS - 1;
const ALGORITHMS: Algorithm[] = ["backtracker", "prim", "kruskal"];
const SOLVERS: Solver[] = ["dfs", "bfs", "astar"];
const SEEDS = [1, 2, 3, 4, 5];

function generate(algorithm: Algorithm, loops: boolean, seed: number) {
  seedRandom(seed);
  const maze = createMaze(COLS, ROWS);
  for (const _ of generateMaze(maze, algorithm, loops));
  return maze;
}

function solve(maze: Maze, solver: Solver, source: number, target: number) {
  const search = solveMaze(maze, solver, source, target);
  let distance = -1;
  let step = search.next();
  while (!step.done) {
    distance = step.value.distance;
    step = search.next();
  }
  return { path: step.value, distance };
}

const openNeighbors = (maze: Maze, cell: number) =>
  [0, 1, 2, 3]
    .map((direction) => passage(maze, cell, direction))
    .filter((next) => next >= 0);

const countPassages = (maze: Maze) =>
  Array.from(maze.walls.keys()).reduce(
    (sum, cell) => sum + openNeighbors(maze, cell).length,
    0,
  ) / 2;

/** Distances by plain relaxation, to check the solvers against. */
function distancesFrom(maze: Maze, source: number) {
  const distances = Array<number>(maze.walls.length).fill(Infinity);
  distances[source] = 0;
  for (let changed = true; changed;) {
    changed = false;
    for (let cell = 0; cell < distances.length; cell += 1) {
      for (const next of openNeighbors(maze, cell)) {
        if (distances[cell] + 1 < distances[next]) {
          distances[next] = distances[cell] + 1;
          changed = true;
        }
      }
    }
  }
  return distances;
}

describe.each(ALGORITHMS)("%s", (algorithm) => {
  test.each(SEEDS)("carves one route between any two cells (%i)", (seed) => {
    const maze = generate(algorithm, false, seed);

    // Connected with one passage fewer than cells: a tree, so no loops.
    expect(Math.max(...distancesFrom(maze, 0))).toBeLessThan(Infinity);
    expect(countPassages(maze)).toBe(LAST);
    expect([...maze.order].sort((a, b) => a - b)).toEqual([
      ...maze.order.keys(),
    ]);
  });

  test.each(SEEDS)("adds loops without breaking walls (%i)", (seed) => {
    const maze = generate(algorithm, true, seed);
    expect(countPassages(maze)).toBeGreaterThan(LAST);

    for (let cell = 0; cell <= LAST; cell += 1) {
      DIRECTIONS.forEach(({ bit, opposite }, direction) => {
        const next = neighbor(maze, cell, direction);
        const open = (maze.walls[cell] & bit) === 0;
        if (next >= 0) {
          expect((maze.walls[next] & opposite) === 0).toBe(open);
        } else {
          // Only the entrance and exit open to the outside.
          const isGate =
            (cell === 0 && bit === W) || (cell === LAST && bit === E);
          expect(open).toBe(isGate);
        }
      });
    }
  });
});

describe.each(SOLVERS)("%s", (solver) => {
  test.each(SEEDS)("finds a walkable route (%i)", (seed) => {
    const maze = generate("prim", true, seed);
    const { path, distance } = solve(maze, solver, 0, LAST);

    expect(path[0]).toBe(0);
    expect(path.at(-1)).toBe(LAST);
    expect(new Set(path).size).toBe(path.length);
    expect(distance).toBe(path.length - 1);
    for (let i = 1; i < path.length; i += 1) {
      expect(openNeighbors(maze, path[i - 1])).toContain(path[i]);
    }
  });

  test("gives up when the target is walled off", () => {
    expect(solve(createMaze(4, 4), solver, 0, 15).path).toEqual([]);
  });
});

test.each(["bfs", "astar"] as const)(
  "%s finds the shortest route",
  (solver) => {
    for (const algorithm of ALGORITHMS) {
      for (const seed of SEEDS) {
        const maze = generate(algorithm, true, seed);
        const source = 5 * COLS + 6;
        const distances = distancesFrom(maze, source);
        const lengths = distances.map(
          (_, target) => solve(maze, solver, source, target).path.length - 1,
        );
        expect(lengths).toEqual(distances);
      }
    }
  },
);
