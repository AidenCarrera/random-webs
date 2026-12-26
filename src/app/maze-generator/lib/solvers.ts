import { getDoors, type Maze } from "./maze";

type Order = "last" | "first" | "best";

/** A room that was searched, and how many steps in. */
type Visit = { room: number; distance: number };

/**
 * All three solvers keep a list of rooms to look at next. They only differ in
 * which one they pick: the last one they added, the first one, or the one
 * that looks best.
 */
function* search(
  maze: Maze,
  from: number,
  to: number,
  order: Order,
): Generator<Visit, number[]> {
  const { rooms } = maze;
  const getDistance = (a: number, b: number) =>
    Math.hypot(
      rooms[a].center.x - rooms[b].center.x,
      rooms[a].center.y - rooms[b].center.y,
    );
  const longestStep = Math.max(
    ...rooms.flatMap(({ neighbors }, room) =>
      neighbors.map((next) => getDistance(room, next.room)),
    ),
  );
  const distances = rooms.map(() => Infinity);
  const previous = rooms.map(() => -1);
  const visited = new Set<number>();
  const waiting = [from];
  distances[from] = 0;

  /** The steps so far, plus the fewest it could take from there. */
  const estimate = (room: number) =>
    // The bit extra settles ties in favor of the room that is closer.
    distances[room] + (getDistance(room, to) / longestStep) * 1.001;
  const pickNext = () => {
    if (order === "last") return waiting.length - 1;
    if (order === "first") return 0;
    // ponytail: looks through the whole list, use a heap for far bigger mazes
    const estimates = waiting.map(estimate);
    return estimates.indexOf(Math.min(...estimates));
  };

  while (waiting.length > 0) {
    const [room] = waiting.splice(pickNext(), 1);
    if (visited.has(room)) continue;
    visited.add(room);
    yield { room, distance: distances[room] };

    if (room === to) {
      const route = [to];
      while (route[0] !== from) route.unshift(previous[route[0]]);
      return route;
    }
    for (const door of getDoors(maze, room)) {
      const distance = distances[room] + 1;
      // Going deep means forgetting about shorter ways.
      const isBetter = order === "last" || distance < distances[door];
      if (visited.has(door) || !isBetter) continue;
      distances[door] = distance;
      previous[door] = room;
      waiting.push(door);
    }
  }
  return [];
}

export const SOLVERS: { name: string; note: string; order: Order }[] = [
  {
    name: "Depth-first",
    note: "Follows every path to its end",
    order: "last",
  },
  {
    name: "Breadth-first",
    note: "Floods all paths at once",
    order: "first",
  },
  { name: "A*", note: "Leans toward the exit", order: "best" },
];

export const startSearch = (
  maze: Maze,
  solver: number,
  from: number,
  to: number,
) => search(maze, from, to, SOLVERS[solver].order);

/** How many steps it takes to every room that can be reached. */
export function measureDepths(maze: Maze, from: number) {
  const nowhere = -1;
  return new Map(
    [...search(maze, from, nowhere, "first")].map(({ room, distance }) => [
      room,
      distance,
    ]),
  );
}
