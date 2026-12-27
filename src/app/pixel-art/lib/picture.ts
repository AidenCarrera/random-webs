import { canvasToBlob } from "@/lib/canvasExport";

import { EMPTY, type Grid } from "./grid";

/** Saved pictures are this wide, so every pixel is a crisp block. */
const EXPORT_WIDTH = 256;
const BEFORE_OPACITY = 0.3;
const AFTER_OPACITY = 0.15;

/** Draws one canvas pixel for every pixel of the grid. */
export function drawGrid(
  canvas: HTMLCanvasElement,
  grid: Grid,
  before?: Grid,
  after?: Grid,
) {
  const size = Math.sqrt(grid.length);
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d")!;

  const paint = (layer: Grid | undefined, opacity: number) => {
    context.globalAlpha = opacity;
    layer?.forEach((color, index) => {
      if (color === EMPTY) return;
      context.fillStyle = color;
      context.fillRect(index % size, Math.floor(index / size), 1, 1);
    });
  };
  paint(after, AFTER_OPACITY);
  paint(before, BEFORE_OPACITY);
  paint(grid, 1);
}

function enlarge(grid: Grid, paper: string) {
  const small = document.createElement("canvas");
  drawGrid(small, grid);
  const large = document.createElement("canvas");
  large.width = large.height = EXPORT_WIDTH;
  const context = large.getContext("2d")!;
  if (paper !== EMPTY) {
    context.fillStyle = paper;
    context.fillRect(0, 0, EXPORT_WIDTH, EXPORT_WIDTH);
  }
  context.imageSmoothingEnabled = false;
  context.drawImage(small, 0, 0, EXPORT_WIDTH, EXPORT_WIDTH);
  return large;
}

export const createPng = async (grid: Grid, paper: string) =>
  URL.createObjectURL(await canvasToBlob(enlarge(grid, paper)));

export async function createGif(
  frames: Grid[],
  framesPerSecond: number,
  paper: string,
) {
  const { GIFEncoder, applyPalette, quantize } = await import("gifenc");
  const gif = GIFEncoder();
  for (const frame of frames) {
    const { data } = enlarge(frame, paper)
      .getContext("2d")!
      .getImageData(0, 0, EXPORT_WIDTH, EXPORT_WIDTH);
    // One of the 256 colors is kept for see-through pixels.
    const palette = quantize(data, 255);
    const pixels = applyPalette(data, palette);
    const transparentIndex = palette.push([0, 0, 0]) - 1;
    pixels.forEach((_, index) => {
      if (data[index * 4 + 3] === 0) pixels[index] = transparentIndex;
    });
    gif.writeFrame(pixels, EXPORT_WIDTH, EXPORT_WIDTH, {
      palette,
      delay: 1000 / framesPerSecond,
      transparent: paper === EMPTY,
      transparentIndex,
    });
  }
  gif.finish();
  return new Blob([gif.bytes().slice()], { type: "image/gif" });
}
