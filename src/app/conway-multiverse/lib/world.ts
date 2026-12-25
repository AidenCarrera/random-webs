import type { Pattern } from "./patterns";
import { birthBit, phaseRules, type Rule } from "./rules";

const SOUP_SIZE = 24;

/** One universe up close: a board of any size that wraps around. */
export class World {
  generation = 0;
  population = 0;
  readonly alive: Uint8Array;
  /** What the board will look like next generation. */
  readonly next: Uint8Array;
  /** How many generations each cell has lived, up to 255. */
  readonly ages: Uint8Array;

  constructor(
    readonly columns: number,
    readonly rows: number,
    private rule: Rule,
    /** Which of the two rules is next, for those that take turns. */
    private phase = 0,
  ) {
    this.alive = new Uint8Array(columns * rows);
    this.next = new Uint8Array(columns * rows);
    this.ages = new Uint8Array(columns * rows);
  }

  private get currentRule() {
    return phaseRules(this.rule)[this.phase];
  }

  /** Nothing comes from nothing, unless the rule says so. */
  get canChange() {
    return this.population > 0 || (this.currentRule & birthBit(0)) !== 0;
  }

  /** Takes over the board as it is, from the next generation on. */
  setRule(rule: Rule) {
    this.rule = rule;
    this.phase = 0;
    this.forecast();
  }

  step() {
    const { alive, next, ages } = this;
    this.population = 0;
    for (let index = 0; index < alive.length; index++) {
      const lives = next[index];
      // Dead cells have no age, so newborns start at one.
      ages[index] = lives * Math.min(255, ages[index] + 1);
      alive[index] = lives;
      this.population += lives;
    }
    this.generation++;
    this.phase = 1 - this.phase;
    this.forecast();
  }

  paint(cells: Iterable<number>, value: 0 | 1) {
    for (const index of cells) {
      this.population += value - this.alive[index];
      this.alive[index] = value;
      this.ages[index] = value;
    }
    this.forecast();
  }

  clear() {
    this.alive.fill(0);
    this.ages.fill(0);
    this.generation = 0;
    this.phase = 0;
    this.population = 0;
    this.forecast();
  }

  scatter() {
    this.clear();
    const soup = Uint8Array.from({ length: SOUP_SIZE ** 2 }, () =>
      Math.random() < 0.5 ? 1 : 0,
    );
    this.load(soup, SOUP_SIZE);
  }

  /** Puts a block of cells in the middle, along with their ages. */
  load(ages: Uint8Array, width: number) {
    const left = Math.floor((this.columns - width) / 2);
    const top = Math.floor((this.rows - ages.length / width) / 2);
    ages.forEach((age, index) => {
      const x = left + (index % width);
      const y = top + Math.floor(index / width);
      if (x < 0 || y < 0 || x >= this.columns || y >= this.rows) return;
      this.ages[y * this.columns + x] = age;
      this.alive[y * this.columns + x] = age > 0 ? 1 : 0;
    });
    this.population = this.alive.reduce((sum, cell) => sum + cell, 0);
    this.forecast();
  }

  /** A copy of another size, whose cells stay centered. */
  resize(columns: number, rows: number) {
    const copy = new World(columns, rows, this.rule, this.phase);
    copy.load(this.ages, this.columns);
    copy.generation = this.generation;
    return copy;
  }

  /** The cells on the way from one to another, so fast strokes have no holes. */
  getLine(from: number, to: number) {
    const { columns } = this;
    const [x, y] = [from % columns, Math.floor(from / columns)];
    const dx = (to % columns) - x;
    const dy = Math.floor(to / columns) - y;
    const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
    return Array.from(
      { length: steps + 1 },
      (_, step) =>
        Math.round(y + (dy * step) / steps) * columns +
        Math.round(x + (dx * step) / steps),
    );
  }

  /** The cells that a pattern would fill with its middle on this one. */
  getStamp({ rows: lines }: Pattern, middle: number) {
    const { columns, rows } = this;
    const left = (middle % columns) - Math.floor(lines[0].length / 2);
    const top = Math.floor(middle / columns) - Math.floor(lines.length / 2);
    const wrap = (place: number, size: number) => (place + size) % size;
    return lines.flatMap((line, y) =>
      [...line].flatMap((cell, x) =>
        cell === "#"
          ? [wrap(top + y, rows) * columns + wrap(left + x, columns)]
          : [],
      ),
    );
  }

  private forecast() {
    const { columns, rows, alive, next, currentRule: rule } = this;
    for (let y = 0; y < rows; y++) {
      const up = ((y + rows - 1) % rows) * columns;
      const row = y * columns;
      const down = ((y + 1) % rows) * columns;
      for (let x = 0; x < columns; x++) {
        const left = (x + columns - 1) % columns;
        const right = (x + 1) % columns;
        const neighbors =
          alive[up + left] +
          alive[up + x] +
          alive[up + right] +
          alive[row + left] +
          alive[row + right] +
          alive[down + left] +
          alive[down + x] +
          alive[down + right];
        next[row + x] = (rule >> (neighbors + 9 * alive[row + x])) & 1;
      }
    }
  }
}
