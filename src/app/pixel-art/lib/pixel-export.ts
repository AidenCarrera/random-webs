import { DEFAULT_COLOR, EXPORT_SIZE } from "../constants";
import type { PixelGrid } from "../types";

export const createFileName = (size: number) => `pixel-art-${size}x${size}.png`;

/** Opaque copy, enlarged so each cell is a crisp block of pixels. */
export function createExportCanvas(grid: PixelGrid, size: number) {
  const scale = EXPORT_SIZE / size;
  const canvas = document.createElement("canvas");
  canvas.width = EXPORT_SIZE;
  canvas.height = EXPORT_SIZE;

  const context = canvas.getContext("2d");
  if (!context) {
    return null;
  }

  context.fillStyle = DEFAULT_COLOR;
  context.fillRect(0, 0, canvas.width, canvas.height);

  grid.forEach((color, index) => {
    context.fillStyle = color;
    context.fillRect(
      (index % size) * scale,
      Math.floor(index / size) * scale,
      scale,
      scale,
    );
  });

  return canvas;
}
