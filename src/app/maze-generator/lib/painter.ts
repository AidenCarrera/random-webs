import { getFloor, tintFloor, type Colors } from "./colors";
import type { Labyrinth } from "./labyrinth";
import type { Maze, Wall } from "./maze";
import type { Point } from "./plans";

export const HEDGE_WIDTH = 0.24;
/** Color of the rooms that turned out to lead nowhere. */
export const FADED = 0.34;

const DRAFT_FADE_SECONDS = 1;
const ROUTE_SECONDS = 1.1;
const FLOOD_SECONDS = 1.4;

type Path = Path2D | CanvasRenderingContext2D;

/** Whether a wall bends around the middle instead of pointing to it. */
export const isArc = (
  { isRound }: Maze,
  { from, to }: Pick<Wall, "from" | "to">,
) =>
  isRound &&
  Math.abs(Math.hypot(from.x, from.y) - Math.hypot(to.x, to.y)) < 0.01;

/** Draws from the first point to the second, which the path must be at. */
function traceWall(path: Path, maze: Maze, wall: Pick<Wall, "from" | "to">) {
  const { from, to } = wall;
  if (!isArc(maze, wall)) {
    path.lineTo(to.x, to.y);
    return;
  }
  const start = Math.atan2(from.y, from.x);
  const end = Math.atan2(to.y, to.x);
  const isBackward = Math.sin(end - start) < 0;
  path.arc(0, 0, Math.hypot(from.x, from.y), start, end, isBackward);
}

type Options = {
  colors: Colors;
  /** Shows where walls could go. */
  isEditing: boolean;
  /** The wall that is about to change. */
  hoveredWall: number | null;
};

/** Draws one maze, as large as the canvas allows. */
export class Painter {
  private roomPaths: Path2D[];
  private colors!: Colors;
  /** The color of every room in this frame. */
  private floors: string[] = [];
  private left: number;
  private top: number;
  private width: number;
  private height: number;
  private scale = 1;
  private origin: Point = { x: 0, y: 0 };

  constructor(
    private context: CanvasRenderingContext2D,
    readonly maze: Maze,
  ) {
    const corners = maze.rooms.flatMap((room) => room.outline);
    // Round mazes reach a bit further than their corners.
    const reach = Math.max(...corners.map(({ x, y }) => Math.hypot(x, y)));
    const xs = maze.isRound ? [-reach, reach] : corners.map(({ x }) => x);
    const ys = maze.isRound ? [-reach, reach] : corners.map(({ y }) => y);
    this.left = Math.min(...xs);
    this.top = Math.min(...ys);
    this.width = Math.max(...xs) - this.left;
    this.height = Math.max(...ys) - this.top;

    this.roomPaths = maze.rooms.map(({ outline }) => {
      const path = new Path2D();
      path.moveTo(outline[0].x, outline[0].y);
      outline.forEach((from, corner) => {
        const to = outline[(corner + 1) % outline.length];
        traceWall(path, maze, { from, to });
      });
      return path;
    });
  }

  /** Turns a spot on the canvas, in pixels, into one in the maze. */
  locate({ x, y }: Point): Point {
    return {
      x: (x - this.origin.x) / this.scale,
      y: (y - this.origin.y) / this.scale,
    };
  }

  draw(labyrinth: Labyrinth, options: Options) {
    this.fit();
    this.colors = options.colors;
    const { walls } = this.colors;
    const floor = getFloor(walls);
    const isDrafting = labyrinth.phase === "drafting";
    this.floors = this.maze.rooms.map((_, room) =>
      !isDrafting || labyrinth.draft.dug.has(room) ? floor : walls,
    );
    this.colorDraft(labyrinth);
    if (labyrinth.search) this.colorSearch(labyrinth);
    else if (!isDrafting) this.colorWalk(labyrinth);
    this.fillRooms();
    this.drawWalls(labyrinth, options);

    if (isDrafting) {
      this.drawDot(this.maze.rooms[labyrinth.draft.head].center);
      return;
    }
    if (labyrinth.phase !== "escaped") {
      this.drawFlag(this.maze.rooms[this.maze.exit].center);
    }
    this.drawDot(labyrinth.explorer.position);
  }

  private fit() {
    const { context, width, height } = this;
    const { canvas } = context;
    const ratio = Math.min(2, window.devicePixelRatio);
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (canvas.width !== Math.round(w * ratio)) {
      canvas.width = Math.round(w * ratio);
    }
    if (canvas.height !== Math.round(h * ratio)) {
      canvas.height = Math.round(h * ratio);
    }
    this.scale = Math.max(
      1,
      Math.min(w / (width + HEDGE_WIDTH), h / (height + HEDGE_WIDTH)),
    );
    this.origin = {
      x: w / 2 - (this.left + width / 2) * this.scale,
      y: h / 2 - (this.top + height / 2) * this.scale,
    };
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    const zoom = this.scale * ratio;
    const { x, y } = this.origin;
    context.setTransform(zoom, 0, 0, zoom, x * ratio, y * ratio);
    context.lineCap = "round";
    context.lineJoin = "round";
  }

  /** The order the rooms were dug in, which fades once the maze is done. */
  private colorDraft({ phase, phaseAge, draft, search }: Labyrinth) {
    const age = phase === "drafting" ? 0 : phaseAge / DRAFT_FADE_SECONDS;
    if (phase === "escaped" || search || age >= 1) return;
    let order = 0;
    for (const room of draft.dug) {
      const strength = draft.waiting.has(room) ? 1 : FADED;
      const depth = order++ / this.maze.rooms.length;
      this.floors[room] = tintFloor(this.colors, depth, strength * (1 - age));
    }
  }

  private colorSearch({ search }: Labyrinth) {
    const { distances, route, routeAge } = search!;
    const furthest = Math.max(1, ...distances.values());
    const share = Math.min(1, routeAge / ROUTE_SECONDS);
    const reached = new Set(route?.slice(0, Math.ceil(route.length * share)));
    for (const [room, distance] of distances) {
      const strength = reached.has(room) ? 1 : 1 - (1 - FADED) * share;
      this.floors[room] = tintFloor(this.colors, distance / furthest, strength);
    }
  }

  /** The way here in full color, and the detours in a lighter one. */
  private colorWalk({ depths, visited, path, phase, phaseAge }: Labyrinth) {
    const furthest = Math.max(1, ...depths.values());
    // Getting out shows how deep the whole maze is.
    const flood =
      phase === "escaped" ? (phaseAge / FLOOD_SECONDS) * furthest : -1;
    for (const [room, depth] of depths) {
      if (!visited.has(room) && depth > flood) continue;
      const strength = path.has(room) ? 1 : FADED;
      this.floors[room] = tintFloor(this.colors, depth / furthest, strength);
    }
  }

  /** Fills all rooms of one color at once, which is a lot faster. */
  private fillRooms() {
    const { context } = this;
    const paths = new Map<string, Path2D>();
    this.floors.forEach((color, room) => {
      const path = paths.get(color) ?? new Path2D();
      path.addPath(this.roomPaths[room]);
      paths.set(color, path);
    });
    // The outline covers the hairline between two rooms.
    context.lineWidth = 1 / this.scale;
    for (const [color, path] of paths) {
      context.fillStyle = color;
      context.strokeStyle = color;
      context.fill(path);
      context.stroke(path);
    }
  }

  private drawWalls(
    { phase, draft }: Labyrinth,
    { isEditing, hoveredWall }: Options,
  ) {
    const { context, maze } = this;
    const hedges = new Path2D();
    const faint = new Path2D();
    for (const wall of maze.walls) {
      const { from, rooms, isStanding } = wall;
      const isUndug =
        phase === "drafting" && rooms.every((room) => !draft.dug.has(room));
      // The way in and the way out stay open.
      const isBuildable = isEditing && rooms.length > 1;
      if (!isStanding && !isBuildable) continue;
      const path = isStanding && !isUndug ? hedges : faint;
      path.moveTo(from.x, from.y);
      traceWall(path, maze, wall);
    }
    const { walls } = this.colors;
    // Dashes look like something is missing there.
    if (isEditing) context.setLineDash([0.1, 0.15]);
    context.strokeStyle = isEditing
      ? `color-mix(in srgb, ${walls} 55%, transparent)`
      : `color-mix(in srgb, ${getFloor(walls)} 25%, transparent)`;
    context.lineWidth = (isEditing ? 2 : 1.5) / this.scale;
    context.stroke(faint);
    context.setLineDash([]);
    context.strokeStyle = walls;
    context.lineWidth = HEDGE_WIDTH;
    context.stroke(hedges);

    if (hoveredWall === null) return;
    const wall = maze.walls[hoveredWall];
    context.beginPath();
    context.moveTo(wall.from.x, wall.from.y);
    traceWall(context, maze, wall);
    context.strokeStyle = wall.isStanding
      ? "#e5484d"
      : `color-mix(in srgb, ${walls} 60%, ${getFloor(walls)})`;
    context.stroke();
  }

  private drawFlag({ x, y }: Point) {
    const { context } = this;
    context.beginPath();
    context.moveTo(x - 0.16, y + 0.28);
    context.lineTo(x - 0.16, y - 0.26);
    context.lineTo(x + 0.24, y - 0.1);
    context.lineTo(x - 0.16, y + 0.06);
    context.fillStyle = this.colors.walls;
    context.fill();
    context.strokeStyle = this.colors.walls;
    context.lineWidth = 0.09;
    context.stroke();
  }

  private drawDot({ x, y }: Point) {
    const { context } = this;
    context.beginPath();
    context.arc(x, y, 0.25, 0, 2 * Math.PI);
    context.fillStyle = getFloor(this.colors.walls);
    context.fill();
    context.strokeStyle = this.colors.walls;
    context.lineWidth = 0.13;
    context.stroke();
  }
}

/** The inner wall closest to a spot, if there is one near it. */
export function findWall({ walls }: Maze, { x, y }: Point) {
  let nearest: number | null = null;
  let distance = 0.4;
  walls.forEach(({ from, to, rooms }, index) => {
    if (rooms.length === 1) return;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const along = ((x - from.x) * dx + (y - from.y) * dy) / (dx * dx + dy * dy);
    const share = Math.min(1, Math.max(0, along));
    const gap = Math.hypot(from.x + dx * share - x, from.y + dy * share - y);
    if (gap < distance) [nearest, distance] = [index, gap];
  });
  return nearest;
}
