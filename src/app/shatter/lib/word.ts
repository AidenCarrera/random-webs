import { getCubeSpec } from "./cubes";
import { sway, type Shape } from "./shapes";

export const MAX_WORD_LENGTH = 10;
export const WORD_COLORS = ["#22d3ee", "#e879f9"] as const;

const LAYERS = 3;
const MAX_WIDTH = 6;
/** How far apart cubes of the normal size sit. */
const NORMAL_GAP = 0.14;
const MAX_TEXT_SIZE = 90;

type Cell = { x: number; y: number };

/** Draws the text at a size in pixels and lists the ones it covers. */
function rasterize(text: string, size: number, fontFamily: string): Cell[] {
  const canvas = new OffscreenCanvas(size * (text.length + 1), size * 1.6);
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.font = `800 ${size}px ${fontFamily}`;
  context.textBaseline = "middle";
  context.fillText(text, size / 2, canvas.height / 2);

  const { data, width, height } = context.getImageData(
    0,
    0,
    canvas.width,
    canvas.height,
  );
  const cells: Cell[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 127) cells.push({ x, y });
    }
  }
  return cells;
}

/** Spells a word with the cubes, or returns null if there's nothing to see. */
export function createWord(text: string, fontFamily: string): Shape | null {
  const { count } = getCubeSpec();
  // The bigger the text, the more cubes it takes, so look for the best fit.
  let cells: Cell[] = [];
  for (let size = 6; size <= MAX_TEXT_SIZE; size++) {
    cells = rasterize(text, size, fontFamily);
    if (cells.length * LAYERS >= count) break;
  }
  if (cells.length === 0) return null;

  const left = Math.min(...cells.map(({ x }) => x));
  const right = Math.max(...cells.map(({ x }) => x));
  const top = Math.min(...cells.map(({ y }) => y));
  const bottom = Math.max(...cells.map(({ y }) => y));
  const gap = Math.min(NORMAL_GAP, MAX_WIDTH / (right - left));

  return {
    name: text,
    colors: WORD_COLORS,
    cubeScale: gap / NORMAL_GAP,
    turn: sway,
    place(index, total, _time, out) {
      const spot = (index / total) * cells.length;
      const { x, y } = cells[Math.floor(spot)];
      const layer = Math.floor((spot % 1) * LAYERS) - (LAYERS - 1) / 2;
      out
        .set(x - (left + right) / 2, (top + bottom) / 2 - y, layer)
        .multiplyScalar(gap);
    },
  };
}
