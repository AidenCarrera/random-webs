import { GLYPHS } from "./font";
import { INKS, type Sprite } from "./sprites";

export const WIDTH = 160;
export const HEIGHT = 144;

export const PAPER = "#95a585";
export const LIGHT = "#b4c4a2";
export const DIM = "#7c8c6f";
export const INK = "#1c2119";

type SpriteOptions = {
  /** For letters that aren't in the common palette. */
  inks?: Record<string, string>;
  /** Draws the whole sprite in one color. */
  color?: string;
  scale?: number;
};

type TextOptions = {
  color?: string;
  align?: "left" | "center" | "right";
  scale?: number;
};

const colors = new Map<string, number>();

/** The bytes of a "#rrggbb" color, as one little-endian number. */
function toPixel(color: string) {
  let pixel = colors.get(color);
  if (pixel === undefined) {
    const [r, g, b] = [1, 3, 5].map((at) =>
      parseInt(color.slice(at, at + 2), 16),
    );
    pixel = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
    colors.set(color, pixel);
  }
  return pixel;
}

export function mixColors(from: string, to: string, share: number) {
  const channels = [1, 3, 5].map((at) => {
    const start = parseInt(from.slice(at, at + 2), 16);
    const end = parseInt(to.slice(at, at + 2), 16);
    return Math.round(start + (end - start) * share)
      .toString(16)
      .padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

export function measureText(text: string, scale = 1) {
  let width = -1;
  for (const character of text)
    width += (GLYPHS.get(character) ?? GLYPHS.get("?")!)[0].length + 1;
  return Math.max(0, width) * scale;
}

/** Real pixels, without the soft edges that a canvas gives its shapes. */
export class Lcd {
  readonly pixels: Uint32Array<ArrayBuffer>;
  /** Moves everything that gets drawn, for cameras and shaking. */
  shiftX = 0;
  shiftY = 0;

  constructor(
    readonly width = WIDTH,
    readonly height = HEIGHT,
  ) {
    this.pixels = new Uint32Array(width * height);
  }

  clear(color = PAPER) {
    this.shiftX = 0;
    this.shiftY = 0;
    this.pixels.fill(toPixel(color));
  }

  rect(x: number, y: number, width: number, height: number, color: string) {
    const left = Math.round(x + this.shiftX);
    const top = Math.round(y + this.shiftY);
    const start = Math.max(0, left);
    const end = Math.min(this.width, left + Math.round(width));
    if (end <= start) return;
    const pixel = toPixel(color);
    const bottom = Math.min(this.height, top + Math.round(height));
    for (let row = Math.max(0, top); row < bottom; row++)
      this.pixels.fill(pixel, row * this.width + start, row * this.width + end);
  }

  /** A rectangle without its four corner pixels. */
  box(x: number, y: number, width: number, height: number, color: string) {
    this.rect(x + 1, y, width - 2, height, color);
    this.rect(x, y + 1, width, height - 2, color);
  }

  disc(x: number, y: number, radius: number, color: string) {
    // A little bigger, or circles would end in single pixels.
    const reach = (radius + 0.35) ** 2;
    for (let row = Math.ceil(-radius); row <= radius; row++) {
      const half = Math.floor(Math.sqrt(reach - row * row));
      this.rect(Math.round(x) - half, y + row, half * 2 + 1, 1, color);
    }
  }

  line(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    color: string,
    thickness = 1,
  ) {
    const steps = Math.max(
      1,
      Math.ceil(Math.max(Math.abs(toX - fromX), Math.abs(toY - fromY))),
    );
    for (let step = 0; step <= steps; step++) {
      const x = fromX + ((toX - fromX) * step) / steps;
      const y = fromY + ((toY - fromY) * step) / steps;
      if (thickness > 2) this.disc(x, y, thickness / 2, color);
      else this.rect(x, y, thickness, thickness, color);
    }
  }

  sprite(
    { x: offsetX, y: offsetY, rows }: Sprite,
    x: number,
    y: number,
    { inks = INKS, color, scale = 1 }: SpriteOptions = {},
  ) {
    rows.forEach((row, line) => {
      for (let column = 0; column < row.length; column++) {
        const ink = row[column];
        if (ink === ".") continue;
        this.rect(
          Math.round(x) + (offsetX + column) * scale,
          Math.round(y) + (offsetY + line) * scale,
          scale,
          scale,
          color ?? inks[ink],
        );
      }
    });
  }

  text(
    text: string | number,
    x: number,
    y: number,
    { color = INK, align = "left", scale = 1 }: TextOptions = {},
  ) {
    const characters = String(text);
    const width = measureText(characters, scale);
    let left = Math.round(x);
    if (align === "center") left -= Math.floor(width / 2);
    if (align === "right") left -= width;
    for (const character of characters) {
      const rows = GLYPHS.get(character) ?? GLYPHS.get("?")!;
      this.sprite({ x: 0, y: 0, rows }, left, y, { color, scale });
      left += (rows[0].length + 1) * scale;
    }
  }
}
