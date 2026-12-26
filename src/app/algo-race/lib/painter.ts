import { MAX_VALUE } from "./orders";

const CHANGED_COLOR = "#0f172a";

type Bars = { current: ArrayLike<number>; previous: ArrayLike<number> };

/** Draws the values as bars, with the ones that just changed standing out. */
export function drawBars(
  canvas: HTMLCanvasElement,
  { current, previous }: Bars,
  color: string,
) {
  const context = canvas.getContext("2d")!;
  const width = Math.round(canvas.clientWidth * devicePixelRatio);
  const height = Math.round(canvas.clientHeight * devicePixelRatio);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  context.clearRect(0, 0, width, height);

  const slot = width / current.length;
  const gap = slot >= 4 ? Math.max(1, Math.round(slot * 0.15)) : 0;
  const settled = new Path2D();
  const changed = new Path2D();
  for (let i = 0; i < current.length; i++) {
    const left = Math.round(i * slot);
    const right = Math.round((i + 1) * slot);
    const barHeight = (current[i] / MAX_VALUE) * height;
    const path = current[i] === previous[i] ? settled : changed;
    path.rect(
      left,
      height - barHeight,
      Math.max(1, right - left - gap),
      barHeight,
    );
  }
  context.fillStyle = color;
  context.fill(settled);
  context.fillStyle = CHANGED_COLOR;
  context.fill(changed);
}
