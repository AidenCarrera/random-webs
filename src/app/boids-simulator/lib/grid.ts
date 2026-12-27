/** Numbers kept per boid: x, y, vx, vy, and color. */
export const STRIDE = 5;

/** Sorts boids into cells, so each one only looks at those nearby. */
export class Grid {
  columns = 1;
  rows = 1;
  cells = new Int32Array(0);
  /** Where each cell starts in `sorted`, with the total at the end. */
  starts = new Int32Array(1);
  /** Copies in cell order, since scattered memory is slow to read. */
  sorted = new Float32Array(0);
  private next = new Int32Array(0);

  fill(
    count: number,
    [xs, ys, vxs, vys]: Float32Array[],
    colors: Uint8Array,
    width: number,
    height: number,
    cellSize: number,
  ) {
    this.columns = Math.max(1, Math.floor(width / cellSize));
    this.rows = Math.max(1, Math.floor(height / cellSize));
    const { columns, rows } = this;
    const cellCount = columns * rows;
    if (this.next.length < cellCount) {
      this.next = new Int32Array(cellCount);
      this.starts = new Int32Array(cellCount + 1);
    }
    if (this.cells.length < count) {
      this.cells = new Int32Array(count);
      this.sorted = new Float32Array(count * STRIDE);
    }
    const { cells, starts, sorted, next } = this;

    next.fill(0, 0, cellCount);
    for (let i = 0; i < count; i++) {
      // Those just past an edge count as being right at it.
      const column = Math.min(
        columns - 1,
        Math.max(0, ((xs[i] / width) * columns) | 0),
      );
      const row = Math.min(
        rows - 1,
        Math.max(0, ((ys[i] / height) * rows) | 0),
      );
      cells[i] = row * columns + column;
      next[cells[i]]++;
    }
    let total = 0;
    for (let cell = 0; cell < cellCount; cell++) {
      starts[cell] = total;
      total += next[cell];
      next[cell] = starts[cell];
    }
    starts[cellCount] = total;
    for (let i = 0; i < count; i++) {
      const slot = next[cells[i]]++ * STRIDE;
      sorted[slot] = xs[i];
      sorted[slot + 1] = ys[i];
      sorted[slot + 2] = vxs[i];
      sorted[slot + 3] = vys[i];
      sorted[slot + 4] = colors[i];
    }
  }
}
