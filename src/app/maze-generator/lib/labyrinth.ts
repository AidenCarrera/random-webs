import { createMaze, findDoor, type Maze } from "./maze";
import { draftMaze, type Draft, type Method } from "./methods";
import type { Plan, Point } from "./plans";
import { measureDepths, startSearch } from "./solvers";
import { Walker } from "./walker";

const DRAFT_SECONDS = 2.6;
const SEARCH_SECONDS = 1.8;
/** In rooms per second. */
const EXPLORER_SPEED = 7;

export type Search = {
  solver: number;
  /** Steps to every searched room, in the order they were searched. */
  distances: Map<number, number>;
  /** Null while it's looking, and empty when there is no way. */
  route: number[] | null;
  /** Seconds since the route was found. */
  routeAge: number;
};

export type Status = {
  phase: "drafting" | "open" | "escaped";
  /** How far the explorer has walked. */
  steps: number;
  /** The fewest steps it could take from the start. */
  best: number;
  search: {
    solver: number;
    /** The share of all rooms it has looked at. */
    searched: number;
    /** Null while it's looking. */
    steps: number | null;
  } | null;
};

/** One maze, its explorer, and whatever is being worked out about it. */
export class Labyrinth {
  readonly maze: Maze;
  readonly draft: Draft = { dug: new Set(), waiting: new Set(), head: 0 };
  phase: Status["phase"] = "drafting";
  search: Search | null = null;
  explorer: Walker;
  /** How many steps every room is from the start. */
  depths = new Map<number, number>();
  /** Every room the explorer has been in. */
  visited = new Set<number>();
  /** Seconds since the phase began. */
  phaseAge = 0;
  /** The rooms between the start and the explorer, like Ariadne's. */
  private thread: number[] = [];
  private steps = 0;
  private lastRoom: number;
  private drafting: Generator<void>;
  private searching: ReturnType<typeof startSearch> | null = null;
  private owed = 0;

  constructor(
    plan: Plan,
    private method: Method,
    loops: number,
  ) {
    this.maze = createMaze(plan);
    this.drafting = draftMaze(this.maze, this.draft, method, loops);
    this.lastRoom = this.maze.start;
    this.explorer = new Walker(this.maze, this.maze.start, EXPLORER_SPEED);
  }

  /** Heading points to where the explorer wants to go, if anywhere. */
  update(seconds: number, heading: Point | null) {
    this.phaseAge += seconds;
    if (this.phase === "drafting") {
      const effort = this.maze.rooms.length * this.method.effort;
      this.owed += (seconds / DRAFT_SECONDS) * effort;
      for (; this.owed >= 1 && this.phase === "drafting"; this.owed--) {
        if (this.drafting.next().done) this.restart();
      }
      return;
    }

    this.continueSearch(seconds);
    if (this.phase === "escaped") return;
    if (heading) this.explorer.turnBackToward(heading);
    this.explorer.walk(seconds, () => this.arrive(heading));
  }

  /** Whether nothing changes until someone does something. */
  get isStill() {
    const isSearching = this.search !== null && this.search.route === null;
    return this.phase !== "drafting" && !isSearching && this.explorer.isResting;
  }

  get status(): Status {
    const { phase, steps, search, maze } = this;
    return {
      phase,
      steps,
      best: this.depths.get(maze.exit) ?? 0,
      search: search && {
        solver: search.solver,
        searched: search.distances.size / maze.rooms.length,
        steps: search.route && Math.max(0, search.route.length - 1),
      },
    };
  }

  /** The rooms that led the explorer here, without the detours. */
  get path() {
    return new Set([...this.thread, this.lastRoom]);
  }

  finishDraft() {
    for (const _ of this.drafting);
    if (this.phase === "drafting") this.restart();
  }

  /** Puts the explorer back at the start of the same maze. */
  restart() {
    const { start } = this.maze;
    // Only a new maze fades in.
    this.phaseAge = this.phase === "drafting" ? 0 : Infinity;
    this.phase = "open";
    this.owed = 0;
    this.search = null;
    this.searching = null;
    this.explorer = new Walker(this.maze, start, EXPLORER_SPEED);
    this.depths = measureDepths(this.maze, start);
    this.visited = new Set([start]);
    this.thread = [start];
    this.lastRoom = start;
    this.steps = 0;
  }

  /** Looks for a way out from where the explorer is. */
  solve(solver: number) {
    if (this.phase === "drafting") return;
    const { start, exit } = this.maze;
    const from = this.phase === "open" ? this.explorer.room : start;
    this.search = { solver, distances: new Map(), route: null, routeAge: 0 };
    this.searching = startSearch(this.maze, solver, from, exit);
    this.owed = 0;
  }

  /** Changes a wall, and any solution along with it. */
  setWall(wall: number, isStanding: boolean) {
    this.maze.walls[wall].isStanding = isStanding;
    this.depths = measureDepths(this.maze, this.maze.start);
    if (!this.search) return;
    this.solve(this.search.solver);
    this.continueSearch(Infinity);
    this.search.routeAge = Infinity;
  }

  private continueSearch(seconds: number) {
    const { search, searching } = this;
    if (!search) return;
    if (search.route) search.routeAge += seconds;
    if (!searching) return;

    this.owed += (seconds / SEARCH_SECONDS) * this.maze.rooms.length;
    for (; this.owed >= 1; this.owed--) {
      const step = searching.next();
      if (step.done) {
        search.route = step.value;
        this.searching = null;
        this.owed = 0;
        return;
      }
      search.distances.set(step.value.room, step.value.distance);
    }
  }

  /** Takes note of the room, then picks a door. */
  private arrive(heading: Point | null) {
    const { room } = this.explorer;
    if (room !== this.lastRoom) {
      this.lastRoom = room;
      this.steps++;
      this.visited.add(room);
      this.search = null;
      if (room === this.maze.exit) {
        this.phase = "escaped";
        this.phaseAge = 0;
        return null;
      }
    }

    const door = heading && findDoor(this.maze, room, heading);
    if (door === null) return null;
    if (this.thread.at(-1) !== room) this.thread.push(room);
    // Going back winds the thread up again.
    if (this.thread.at(-2) === door) this.thread.pop();
    return door;
  }
}
