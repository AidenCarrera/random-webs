import { SOURCE_CODE } from "../data/source-code";

const GLYPHS = [...new Set(SOURCE_CODE.replace(/\s/g, ""))].join("");
const CELL = 16;
const TRAIL = 28;
const TRAIL_COLORS = Array.from({ length: TRAIL }, (_, distance) =>
  distance === 0
    ? "#e6ffee"
    : `rgba(0, 255, 0, ${(1 - distance / TRAIL) ** 1.5})`,
);

// Rows per second: a drizzle when idle, a downpour while typing fast.
const IDLE_SPEED = 5;
const FULL_SPEED = 45;
const KEYS_TO_FULL_SPEED = 12;
const CALM_DOWN_SECONDS = 1.5;

type Column = { head: number; speed: number; glyphs: string[] };

const randomGlyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

export class Rain {
  private columns: Column[] = [];
  private rows = 0;
  private energy = 0;

  constructor(
    private ctx: CanvasRenderingContext2D,
    private fontFamily: string,
  ) {}

  resize(width: number, height: number) {
    const scale = Math.min(window.devicePixelRatio, 2);
    const { canvas } = this.ctx;
    canvas.width = width * scale;
    canvas.height = height * scale;

    // Resizing a canvas resets its context.
    this.ctx.scale(scale, scale);
    this.ctx.font = `${CELL}px ${this.fontFamily}`;
    this.ctx.textAlign = "center";
    this.ctx.textBaseline = "top";

    this.rows = Math.ceil(height / CELL);
    this.columns = Array.from({ length: Math.ceil(width / CELL) }, () => ({
      head: Math.random() * (this.rows + TRAIL),
      speed: 0.5 + Math.random(),
      glyphs: Array.from({ length: this.rows }, randomGlyph),
    }));
    this.columns.forEach((_, index) => this.drawColumn(index));
  }

  /** Each key press speeds up the rain and starts a few new drops. */
  excite() {
    this.energy = Math.min(1, this.energy + 1 / KEYS_TO_FULL_SPEED);
    for (let drop = 0; drop < 3; drop++) {
      const column =
        this.columns[Math.floor(Math.random() * this.columns.length)];
      column.head = -Math.random() * 8;
    }
  }

  advance(seconds: number) {
    this.energy *= Math.exp(-seconds / CALM_DOWN_SECONDS);
    const speed = IDLE_SPEED + (FULL_SPEED - IDLE_SPEED) * this.energy;

    this.columns.forEach((column, index) => {
      const previousRow = Math.floor(column.head);
      column.head += column.speed * speed * seconds;
      const row = Math.floor(column.head);
      if (row === previousRow) return;

      if (row - TRAIL > this.rows) column.head = -Math.random() * this.rows;
      else if (row >= 0 && row < this.rows) column.glyphs[row] = randomGlyph();
      this.drawColumn(index);
    });
  }

  private drawColumn(index: number) {
    const { head, glyphs } = this.columns[index];
    const row = Math.floor(head);
    const x = index * CELL;

    this.ctx.clearRect(x, 0, CELL, this.rows * CELL);
    TRAIL_COLORS.forEach((color, distance) => {
      const glyph = glyphs[row - distance];
      if (!glyph) return;
      this.ctx.fillStyle = color;
      this.ctx.fillText(glyph, x + CELL / 2, (row - distance) * CELL);
    });
  }
}
