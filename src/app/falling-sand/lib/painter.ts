import { Material, MATERIALS } from "./materials";
import { METAL_HEAT } from "./rules/heat";
import type { World } from "./world";

const EXPORT_WIDTH = 1200;
const BOLT_COLOR = "#e8f1ff";
const HOT_METAL = ["#c9583a", "#e8743c", "#ffa04d"];

/** As one number per pixel, in the order that canvases store them. */
const pack = (hex: string) => {
  const color = parseInt(hex.slice(1), 16);
  const red = color >> 16;
  const green = (color >> 8) & 255;
  const blue = color & 255;
  return ((255 << 24) | (blue << 16) | (green << 8) | red) >>> 0;
};

const PALETTES = MATERIALS.map(({ colors }) =>
  colors.map((color) => pack(color)),
);
const HOT_METAL_PALETTE = HOT_METAL.map((color) => pack(color));
const BOLT = pack(BOLT_COLOR);

const createPixels = (context: CanvasRenderingContext2D) => {
  const { width, height } = context.canvas;
  const image = context.createImageData(width, height);
  return { image, pixels: new Uint32Array(image.data.buffer) };
};

/** Draws the world a pixel per cell, and whatever gives off light again. */
export class Painter {
  private context: CanvasRenderingContext2D;
  private glowContext: CanvasRenderingContext2D;
  private world?: ReturnType<typeof createPixels>;
  private glow?: ReturnType<typeof createPixels>;

  constructor(
    private canvas: HTMLCanvasElement,
    private glowCanvas: HTMLCanvasElement,
  ) {
    this.context = canvas.getContext("2d", { alpha: false })!;
    this.glowContext = glowCanvas.getContext("2d")!;
  }

  draw({ width, height, cells, life, shade, frame, bolts }: World) {
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = this.glowCanvas.width = width;
      this.canvas.height = this.glowCanvas.height = height;
      this.world = undefined;
    }
    this.world ??= createPixels(this.context);
    this.glow =
      this.glow?.image.width === width && this.glow.image.height === height
        ? this.glow
        : createPixels(this.glowContext);
    const { pixels } = this.world;
    const light = this.glow.pixels;

    for (let i = 0; i < cells.length; i++) {
      const material = cells[i];
      let palette = PALETTES[material];
      let color = shade[i];
      let isLit = false;
      if (material === Material.FIRE || material === Material.LAVA) {
        if ((frame + i) % 7 === 0) color++;
        isLit = true;
      } else if (material === Material.METAL && life[i] > 0) {
        palette = HOT_METAL_PALETTE;
        color = Math.floor((life[i] / (METAL_HEAT + 1)) * 3);
        isLit = life[i] > 24;
      } else if (material === Material.FUSE && life[i] > 0) {
        palette = PALETTES[Material.FIRE];
        color = frame + i;
        isLit = true;
      } else if (material === Material.TAP && i % 2 === 0) {
        palette = PALETTES[life[i]] ?? palette;
      }
      pixels[i] = palette[color % palette.length];
      light[i] = isLit ? pixels[i] : 0;
    }
    for (const { cells: path, framesLeft } of bolts) {
      // Lightning flickers.
      if (framesLeft % 4 === 1) continue;
      for (const index of path) pixels[index] = light[index] = BOLT;
    }
    this.context.putImageData(this.world.image, 0, 0);
    this.glowContext.putImageData(this.glow.image, 0, 0);
  }

  /** A bigger picture, with the light painted in. */
  capture() {
    const { width, height } = this.canvas;
    const scale = Math.max(1, Math.round(EXPORT_WIDTH / width));
    const picture = document.createElement("canvas");
    picture.width = width * scale;
    picture.height = height * scale;
    const context = picture.getContext("2d")!;
    context.imageSmoothingEnabled = false;
    context.drawImage(this.canvas, 0, 0, picture.width, picture.height);

    // Shrinking the light and enlarging it again blurs it in every browser.
    const small = document.createElement("canvas");
    small.width = Math.ceil(width / 6);
    small.height = Math.ceil(height / 6);
    const smallContext = small.getContext("2d")!;
    smallContext.imageSmoothingQuality = "high";
    smallContext.drawImage(this.glowCanvas, 0, 0, small.width, small.height);
    context.globalCompositeOperation = "lighter";
    context.globalAlpha = 0.6;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(small, 0, 0, picture.width, picture.height);
    return picture.toDataURL("image/png");
  }
}
