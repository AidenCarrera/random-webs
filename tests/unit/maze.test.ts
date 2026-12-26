import { describe, expect, test } from "vitest";

import { Labyrinth } from "../../src/app/maze-generator/lib/labyrinth";
import {
  createMaze,
  findDoor,
  getDoors,
  type Maze,
} from "../../src/app/maze-generator/lib/maze";
import {
  draftMaze,
  METHODS,
  type Draft,
  type Method,
} from "../../src/app/maze-generator/lib/methods";
import {
  createPlan,
  SHAPES,
  type Shape,
} from "../../src/app/maze-generator/lib/plans";
import {
  measureDepths,
  SOLVERS,
  startSearch,
} from "../../src/app/maze-generator/lib/solvers";
import { seedRandom } from "./seeded-random";

const SEEDS = [1, 2, 3];

function draft(shape: Shape, method: Method, loops: number, seed: number) {
  seedRandom(seed);
  const maze = createMaze(createPlan(shape, 12));
  const progress: Draft = { dug: new Set(), waiting: new Set(), head: 0 };
  for (const _ of draftMaze(maze, progress, method, loops));
  return { maze, progress };
}

/** Distances by plain relaxation, to check the solvers against. */
function measure(maze: Maze, from: number, getNext = getDoors) {
  const distances = maze.rooms.map(() => Infinity);
  distances[from] = 0;
  for (let hasChanged = true; hasChanged;) {
    hasChanged = false;
    distances.forEach((distance, room) => {
      for (const next of getNext(maze, room)) {
        if (distance + 1 >= distances[next]) continue;
        distances[next] = distance + 1;
        hasChanged = true;
      }
    });
  }
  return distances;
}

const countDoors = (maze: Maze) =>
  maze.rooms.reduce((sum, _, room) => sum + getDoors(maze, room).length, 0) / 2;

describe.each(SHAPES)("%s", (shape) => {
  test("has no rooms that are cut off, at any size", () => {
    for (let size = 8; size <= 32; size++) {
      const maze = createMaze(createPlan(shape, size));
      const distances = measure(maze, 0, ({ rooms }, room) =>
        rooms[room].neighbors.map((next) => next.room),
      );
      expect(Math.max(...distances), `size ${size}`).toBeLessThan(Infinity);
      // Rooms that only touch at a corner, or overlap, would break this.
      for (const { rooms } of maze.walls) {
        expect(rooms.length).toBeLessThanOrEqual(2);
      }
    }
  });

  test.each(METHODS)("has one way between any two rooms by $name", (method) => {
    for (const seed of SEEDS) {
      const { maze, progress } = draft(shape, method, 0, seed);
      expect(Math.max(...measure(maze, 0))).toBeLessThan(Infinity);
      // One door less than there are rooms, so there are no loops.
      expect(countDoors(maze)).toBe(maze.rooms.length - 1);
      expect(progress.dug.size).toBe(maze.rooms.length);
      expect(progress.waiting.size).toBe(0);
    }
  });

  test("gets more ways around with loops", () => {
    const { maze } = draft(shape, METHODS[0], 1, 4);
    expect(countDoors(maze)).toBeGreaterThan(maze.rooms.length + 3);
  });

  test("is solved by every solver, and the shortest way by two", () => {
    for (const seed of SEEDS) {
      const { maze } = draft(shape, METHODS[1], 0.6, seed);
      const from = Math.floor(maze.rooms.length / 3);
      const distances = measure(maze, from);
      for (let to = 0; to < maze.rooms.length; to += 7) {
        SOLVERS.forEach(({ order }, solver) => {
          const steps = startSearch(maze, solver, from, to);
          let last = 0;
          let step = steps.next();
          while (!step.done) {
            last = step.value.distance;
            step = steps.next();
          }
          const route = step.value;
          expect(route[0]).toBe(from);
          expect(route.at(-1)).toBe(to);
          expect(last).toBe(route.length - 1);
          route.slice(1).forEach((room, index) => {
            expect(getDoors(maze, route[index])).toContain(room);
          });
          if (order !== "last") expect(route.length - 1).toBe(distances[to]);
        });
      }
    }
  });
});

test("solvers give up when there is no way", () => {
  const maze = createMaze(createPlan("Hexagon", 8));
  const steps = startSearch(maze, 1, maze.start, maze.exit);
  let step = steps.next();
  while (!step.done) step = steps.next();
  expect(step.value).toEqual([]);
});

test("the best guess searches less than a flood", () => {
  const count = (solver: number) => {
    const { maze } = draft("Square", METHODS[1], 1, 9);
    return [...startSearch(maze, solver, maze.start, maze.exit)].length;
  };
  expect(count(2)).toBeLessThan(count(1));
});

test("depths are the fewest steps to every room", () => {
  const { maze } = draft("Round", METHODS[0], 0.5, 5);
  const depths = measureDepths(maze, maze.start);
  measure(maze, maze.start).forEach((distance, room) => {
    expect(depths.get(room)).toBe(distance);
  });
});

test("walks out along a route, and only keeps the way without detours", () => {
  seedRandom(6);
  const labyrinth = new Labyrinth(createPlan("Square", 8), METHODS[0], 0);
  labyrinth.finishDraft();
  const { maze } = labyrinth;
  const getCenter = (room: number) => maze.rooms[room].center;
  const walkTo = (room: number) => {
    const from = getCenter(labyrinth.explorer.room);
    const to = getCenter(room);
    const heading = { x: (to.x - from.x) * 99, y: (to.y - from.y) * 99 };
    // One room takes a seventh of a second.
    labyrinth.update(0.08, heading);
    labyrinth.update(0.08, null);
    expect(labyrinth.explorer.room).toBe(room);
  };

  labyrinth.solve(1);
  labyrinth.update(9, null);
  const route = labyrinth.search!.route!;
  // Goes one step back on the way, which shouldn't stay on the path.
  walkTo(route[1]);
  walkTo(route[2]);
  walkTo(route[1]);
  expect(labyrinth.path).toEqual(new Set(route.slice(0, 2)));
  expect(labyrinth.visited).toEqual(new Set(route.slice(0, 3)));
  route.slice(2).forEach(walkTo);

  expect(labyrinth.path).toEqual(new Set(route));
  const best = route.length - 1;
  expect(labyrinth.status).toMatchObject({
    phase: "escaped",
    steps: best + 2,
    best,
  });
  labyrinth.restart();
  expect(labyrinth.status).toMatchObject({ phase: "open", steps: 0 });
});

describe("findDoor", () => {
  test("takes the door that fits best, but never a wall", () => {
    const maze = createMaze(createPlan("Square", 8));
    const right = { x: 9, y: 1 };
    expect(findDoor(maze, 0, right)).toBeNull();
    for (const wall of maze.walls) wall.isStanding = false;
    expect(findDoor(maze, 0, right)).toBe(1);
    expect(findDoor(maze, 0, { x: 1, y: 9 })).toBe(8);
    expect(findDoor(maze, 0, { x: -5, y: -5 })).toBeNull();
    // Already closer than the next room is.
    expect(findDoor(maze, 0, { x: 0.3, y: 0 })).toBeNull();
  });
});
