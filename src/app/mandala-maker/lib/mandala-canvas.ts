import { Pen, type PenInput } from "./pen";
import {
  drawEnd,
  drawPiece,
  drawStrokes,
  type Stroke,
  type Style,
} from "./strokes";

const MAX_REPLAY_FRAMES = 60 * 8;

/** Clears to black, with the origin in the middle. */
function prepare(ctx: CanvasRenderingContext2D, scale: number) {
  const { width, height } = ctx.canvas;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, width, height);
  ctx.setTransform(scale, 0, 0, scale, width / 2, height / 2);
}

export class MandalaCanvas {
  private ctx: CanvasRenderingContext2D;
  private strokes: Stroke[] = [];
  private pen: Pen | null = null;
  private distance = 0;
  private scale = 1;
  private replayFrame = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
  }

  resize(width: number, height: number) {
    this.scale = Math.min(devicePixelRatio, 3);
    this.canvas.width = Math.round(width * this.scale);
    this.canvas.height = Math.round(height * this.scale);
    this.redraw();
  }

  show(strokes: Stroke[]) {
    const isUnchanged =
      strokes.length === this.strokes.length &&
      strokes.every((stroke, i) => stroke === this.strokes[i]);
    if (isUnchanged) return;
    this.stopReplay();
    this.strokes = strokes;
    this.redraw();
  }

  start(style: Style, input: PenInput) {
    if (this.replayFrame) {
      this.stopReplay();
      this.redraw();
    }
    this.pen = new Pen(style, input, this.distance);
    drawPiece(this.ctx, this.pen.stroke, 0);
  }

  move(input: PenInput) {
    if (!this.pen?.moveTo(input)) return;
    const { stroke } = this.pen;
    drawPiece(this.ctx, stroke, stroke.points.length - 1);
  }

  finish() {
    if (!this.pen) return null;
    const { stroke, lastPoint } = this.pen;
    drawEnd(this.ctx, stroke);
    this.pen = null;
    this.distance = lastPoint.distance;
    // Already on the canvas, so showing it again needs no redraw.
    this.strokes = [...this.strokes, stroke];
    return stroke;
  }

  replay(onEnd: () => void) {
    this.stopReplay();
    prepare(this.ctx, this.scale);
    const pieces = drawStrokes(this.ctx, this.strokes);
    const total = this.strokes.reduce(
      (sum, { points }) => sum + points.length,
      0,
    );
    const perFrame = Math.max(1, total / MAX_REPLAY_FRAMES);

    let due = 0;
    const step = () => {
      for (due += perFrame; due >= 1; due--) {
        if (!pieces.next().done) continue;
        this.replayFrame = 0;
        onEnd();
        return;
      }
      this.replayFrame = requestAnimationFrame(step);
    };
    this.replayFrame = requestAnimationFrame(step);
  }

  skipReplay() {
    this.stopReplay();
    this.redraw();
  }

  stopReplay() {
    cancelAnimationFrame(this.replayFrame);
    this.replayFrame = 0;
  }

  /** Draws the strokes again at a higher resolution than most screens. */
  toPng() {
    const scale = Math.max(2, this.scale);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round((this.canvas.width / this.scale) * scale);
    canvas.height = Math.round((this.canvas.height / this.scale) * scale);
    const ctx = canvas.getContext("2d", { alpha: false })!;
    prepare(ctx, scale);
    for (const _ of drawStrokes(ctx, this.strokes));
    return canvas.toDataURL("image/png");
  }

  private redraw() {
    prepare(this.ctx, this.scale);
    const strokes = this.pen
      ? [...this.strokes, this.pen.stroke]
      : this.strokes;
    for (const _ of drawStrokes(this.ctx, strokes));
  }
}
