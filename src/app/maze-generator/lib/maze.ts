import type { Plan, Point } from "./plans";

export type Wall = {
  from: Point;
  to: Point;
  /** The rooms on its sides. The outer walls only have one. */
  rooms: number[];
  isStanding: boolean;
};

export type Room = {
  center: Point;
  outline: Point[];
  neighbors: { room: number; wall: number }[];
};

export type Maze = {
  rooms: Room[];
  walls: Wall[];
  start: number;
  exit: number;
  /** Some walls bend around the middle, which is at zero. */
  isRound: boolean;
};

const toKey = ({ x, y }: Point) => `${x.toFixed(3)} ${y.toFixed(3)}`;

const getMiddle = (points: Point[]): Point => ({
  x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
  y: points.reduce((sum, { y }) => sum + y, 0) / points.length,
});

/** A maze with every wall still standing. */
export function createMaze({ outlines, isRound = false }: Plan): Maze {
  const walls = new Map<string, Wall>();
  const rooms = outlines.map((outline, room): Room => {
    outline.forEach((from, corner) => {
      const to = outline[(corner + 1) % outline.length];
      const key = [toKey(from), toKey(to)].sort().join();
      const wall = walls.get(key);
      if (wall) wall.rooms.push(room);
      else walls.set(key, { from, to, rooms: [room], isStanding: true });
    });
    return { center: getMiddle(outline), outline, neighbors: [] };
  });

  const list = [...walls.values()];
  list.forEach(({ rooms: [first, second] }, wall) => {
    if (second === undefined) return;
    rooms[first].neighbors.push({ room: second, wall });
    rooms[second].neighbors.push({ room: first, wall });
  });
  return { rooms, walls: list, start: 0, exit: rooms.length - 1, isRound };
}

/** The rooms that can be walked to from this one. */
export const getDoors = ({ rooms, walls }: Maze, room: number) =>
  rooms[room].neighbors
    .filter(({ wall }) => !walls[wall].isStanding)
    .map((neighbor) => neighbor.room);

/** The door closest to the way someone wants to go, if any is close enough. */
export function findDoor(maze: Maze, room: number, heading: Point) {
  const { center } = maze.rooms[room];
  const distance = Math.hypot(heading.x, heading.y);
  let best: number | null = null;
  let bestFit = 0.4;
  for (const door of getDoors(maze, room)) {
    const x = maze.rooms[door].center.x - center.x;
    const y = maze.rooms[door].center.y - center.y;
    const step = Math.hypot(x, y);
    const fit = (x * heading.x + y * heading.y) / (step * distance);
    // It has to get closer, or it would run back and forth.
    if (fit > bestFit && fit > step / (2 * distance)) {
      best = door;
      bestFit = fit;
    }
  }
  return best;
}
