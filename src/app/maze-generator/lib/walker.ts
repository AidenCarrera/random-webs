import type { Maze } from "./maze";
import type { Point } from "./plans";

/** Walks through a maze, from the middle of one room to the next. */
export class Walker {
  private from: number;
  private progress = 1;

  constructor(
    private maze: Maze,
    /** The room it's in, or on its way to. */
    public room: number,
    /** In rooms per second. */
    private speed: number,
  ) {
    this.from = room;
  }

  get isResting() {
    return this.progress === 1;
  }

  get position(): Point {
    const { center: from } = this.maze.rooms[this.from];
    const { center: to } = this.maze.rooms[this.room];
    return {
      x: from.x + (to.x - from.x) * this.progress,
      y: from.y + (to.y - from.y) * this.progress,
    };
  }

  /** Walks on, and asks for the next room whenever it gets to one. */
  walk(seconds: number, getNext: () => number | null) {
    let left = seconds * this.speed;
    while (left > 1e-6) {
      if (this.isResting) {
        const next = getNext();
        if (next === null) return;
        this.from = this.room;
        this.room = next;
        this.progress = 0;
      }
      const step = Math.min(left, 1 - this.progress);
      this.progress = Math.min(1, this.progress + step);
      left -= step;
    }
  }

  /** Changes its mind on the way to a room. */
  turnBackToward({ x, y }: Point) {
    if (this.isResting) return;
    const { center: from } = this.maze.rooms[this.from];
    const { center: to } = this.maze.rooms[this.room];
    if ((to.x - from.x) * x + (to.y - from.y) * y >= 0) return;
    [this.from, this.room] = [this.room, this.from];
    this.progress = 1 - this.progress;
  }
}
