import type { Maze } from "./maze";

/** How far a maze has come while it's being drafted. */
export type Draft = {
  /** Rooms that are part of it by now. */
  dug: Set<number>;
  /** Rooms that still get another look. */
  waiting: Set<number>;
  /** The room it just got to. */
  head: number;
};

const pick = <T>(items: readonly T[]) =>
  items[Math.floor(Math.random() * items.length)];

function shuffle<T>(items: T[]) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** Digs until it gets stuck, then goes back to the last fork. */
function* backtrack({ rooms, walls }: Maze, draft: Draft) {
  const trail = [Math.floor(Math.random() * rooms.length)];
  draft.dug.add(trail[0]);
  while (trail.length > 0) {
    const room = trail.at(-1)!;
    draft.head = room;
    const next = pick(
      rooms[room].neighbors.filter((option) => !draft.dug.has(option.room)),
    );
    if (next) {
      walls[next.wall].isStanding = false;
      draft.dug.add(next.room);
      draft.waiting.add(room);
      trail.push(next.room);
    } else {
      draft.waiting.delete(room);
      trail.pop();
    }
    yield;
  }
}

/** Grows outward from one room, like a crystal. */
function* grow({ rooms, walls }: Maze, draft: Draft) {
  const { dug, waiting } = draft;
  const dig = (room: number) => {
    draft.head = room;
    dug.add(room);
    waiting.delete(room);
    for (const { room: next } of rooms[room].neighbors) {
      if (!dug.has(next)) waiting.add(next);
    }
  };

  dig(Math.floor(Math.random() * rooms.length));
  yield;
  while (waiting.size > 0) {
    const room = pick([...waiting]);
    const doors = rooms[room].neighbors.filter((next) => dug.has(next.room));
    walls[pick(doors).wall].isStanding = false;
    dig(room);
    yield;
  }
}

/** Joins random neighbors, as long as there was no way between them yet. */
function* join({ rooms, walls }: Maze, draft: Draft) {
  const parents = rooms.map((_, room) => room);
  const findIsland = (room: number) => {
    while (parents[room] !== room) {
      // Shortens the way for next time.
      parents[room] = parents[parents[room]];
      room = parents[room];
    }
    return room;
  };

  const inner = walls.filter((wall) => wall.rooms.length === 2);
  for (const wall of shuffle(inner)) {
    const [first, second] = wall.rooms;
    const [island, other] = [findIsland(first), findIsland(second)];
    if (island === other) continue;
    parents[island] = other;
    wall.isStanding = false;
    draft.dug.add(first).add(second);
    draft.head = second;
    yield;
  }
}

/** Knocks through some dead ends, so there is more than one way around. */
function* addLoops({ rooms, walls }: Maze, draft: Draft, share: number) {
  const getClosed = (room: number) =>
    rooms[room].neighbors.filter(({ wall }) => walls[wall].isStanding);
  const isDeadEnd = (room: number) =>
    getClosed(room).length === rooms[room].neighbors.length - 1;

  for (const room of shuffle([...rooms.keys()].filter(isDeadEnd))) {
    if (!isDeadEnd(room) || Math.random() > share) continue;
    const closed = getClosed(room);
    if (closed.length === 0) continue;
    // Joining two dead ends gets rid of both at once.
    const others = closed.filter((next) => isDeadEnd(next.room));
    walls[pick(others.length > 0 ? others : closed).wall].isStanding = false;
    draft.head = room;
    yield;
  }
}

export const METHODS = [
  {
    name: "Backtracker",
    note: "Long, winding paths",
    draft: backtrack,
    /** About how many steps it takes for each room. */
    effort: 2,
  },
  { name: "Prim's", note: "Short, twisty dead ends", draft: grow, effort: 1 },
  {
    name: "Kruskal's",
    note: "Islands that grow together",
    draft: join,
    effort: 1,
  },
];

export type Method = (typeof METHODS)[number];

/** Turns a plan into a maze, one step at a time. */
export function* draftMaze(
  maze: Maze,
  draft: Draft,
  method: Method,
  loops: number,
) {
  yield* method.draft(maze, draft);
  yield* addLoops(maze, draft, loops);

  draft.waiting.clear();
  // Gates in the outer wall, unless the exit is in the middle.
  for (const gate of [maze.start, maze.exit]) {
    const wall = maze.walls.find(
      ({ rooms }) => rooms.length === 1 && rooms[0] === gate,
    );
    if (wall) wall.isStanding = false;
  }
}
