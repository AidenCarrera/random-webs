const COLUMN_WIDTH = 6;
/** Below 1, so neighbors overlap a little instead of leaving gaps. */
const PACKING = 0.7;
const ROLL_STEPS = 24;

/** How high everything that has landed reaches, column by column. */
export class Pile {
  private heights: Float32Array;

  constructor(private width: number) {
    this.heights = new Float32Array(Math.ceil(width / COLUMN_WIDTH));
  }

  get averageHeight() {
    const total = this.heights.reduce((sum, height) => sum + height, 0);
    return total / this.heights.length;
  }

  /** How high the center of a ball would lie at x. The sides are walls. */
  getRest(x: number, radius: number) {
    if (x < 0 || x > this.width) return Infinity;
    let rest = radius;
    this.eachColumn(x, radius, (column, bulge) => {
      rest = Math.max(rest, this.heights[column] + bulge);
    });
    return rest;
  }

  /** Lets a ball roll downhill from x, and returns where it comes to rest. */
  add(x: number, radius: number) {
    let rest = this.getRest(x, radius);
    for (let step = 0; step < ROLL_STEPS; step++) {
      const left = this.getRest(x - COLUMN_WIDTH, radius);
      const right = this.getRest(x + COLUMN_WIDTH, radius);
      if (Math.min(left, right) >= rest) break;
      x += left < right ? -COLUMN_WIDTH : COLUMN_WIDTH;
      rest = Math.min(left, right);
    }

    this.eachColumn(x, radius, (column, bulge) => {
      const top = rest + bulge * PACKING;
      this.heights[column] = Math.max(this.heights[column], top);
    });
    return { x, rest };
  }

  private eachColumn(
    x: number,
    radius: number,
    visit: (column: number, bulge: number) => void,
  ) {
    const first = Math.max(0, Math.ceil((x - radius) / COLUMN_WIDTH));
    const last = Math.min(
      this.heights.length - 1,
      Math.floor((x + radius) / COLUMN_WIDTH),
    );
    for (let column = first; column <= last; column++) {
      const distance = column * COLUMN_WIDTH - x;
      visit(column, Math.sqrt(radius ** 2 - distance ** 2));
    }
  }
}
