import { getFloor, tintFloor, type Colors } from "../lib/colors";
import type { Labyrinth } from "../lib/labyrinth";
import type { Maze, Wall } from "../lib/maze";
import { FADED, HEDGE_WIDTH, isArc } from "../lib/painter";
import type { Point } from "../lib/plans";
import styles from "../styles.module.css";

const MARGIN = 0.4;
const INK = "#000";
const INK_WIDTH = 0.12;

const write = ({ x, y }: Point) => `${x.toFixed(3)} ${y.toFixed(3)}`;

/** Leads on from the first point, which the path must be at. */
function toSegment(maze: Maze, wall: Pick<Wall, "from" | "to">) {
  const { from, to } = wall;
  if (!isArc(maze, wall)) return `L${write(to)}`;
  const radius = Math.hypot(from.x, from.y).toFixed(3);
  const isClockwise = from.x * to.y - from.y * to.x > 0 ? 1 : 0;
  return `A${radius} ${radius} 0 0 ${isClockwise} ${write(to)}`;
}

/** Every standing wall as one SVG path. */
export const toPath = (maze: Maze) =>
  maze.walls
    .filter((wall) => wall.isStanding)
    .map((wall) => `M${write(wall.from)}${toSegment(maze, wall)}`)
    .join("");

const toRoomPath = (maze: Maze, room: number) => {
  const { outline } = maze.rooms[room];
  const sides = outline.map((from, corner) =>
    toSegment(maze, { from, to: outline[(corner + 1) % outline.length] }),
  );
  return `M${write(outline[0])}${sides.join("")}z`;
};

/** Every depth in a pale color, and the way that is showing in a full one. */
function colorFloors(
  { maze, depths, search, path }: Labyrinth,
  colors: Colors,
) {
  const furthest = Math.max(1, ...depths.values());
  const way = new Set(search?.route ?? path);
  return maze.rooms.map((_, room) => {
    const depth = depths.get(room);
    if (depth === undefined) return getFloor(colors.walls);
    return tintFloor(colors, depth / furthest, way.has(room) ? 1 : FADED);
  });
}

type PrintoutProps = {
  labyrinth: Labyrinth;
  /** Left out for black on white. */
  colors?: Colors;
};

/** The maze on its own, which only shows up on paper. */
export function Printout({ labyrinth, colors }: PrintoutProps) {
  const { maze } = labyrinth;
  const corners = maze.rooms.flatMap((room) => room.outline);
  const left = Math.min(...corners.map(({ x }) => x)) - MARGIN;
  const top = Math.min(...corners.map(({ y }) => y)) - MARGIN;
  const width = Math.max(...corners.map(({ x }) => x)) + MARGIN - left;
  const height = Math.max(...corners.map(({ y }) => y)) + MARGIN - top;
  const { x, y } = maze.rooms[maze.exit].center;
  const ink = colors?.walls ?? INK;

  return (
    <div className={styles.printout}>
      <svg viewBox={`${left} ${top} ${width} ${height}`}>
        {colors &&
          colorFloors(labyrinth, colors).map((color, room) => (
            <path
              key={room}
              d={toRoomPath(maze, room)}
              // The outline covers the hairline between two rooms.
              style={{ fill: color, stroke: color, strokeWidth: 0.03 }}
            />
          ))}
        <path
          d={toPath(maze)}
          fill="none"
          stroke={ink}
          strokeLinecap="round"
          strokeWidth={colors ? HEDGE_WIDTH : INK_WIDTH}
        />
        <path d={`M${x} ${y - 0.3}l.3 .3-.3 .3-.3-.3z`} fill={ink} />
      </svg>
    </div>
  );
}
