import { loadFont } from "@/lib/load-font";

import type { Picture } from "../hooks/use-picture";
import {
  getCharacters,
  getLight,
  parseHex,
  pickCharacter,
  type Settings,
} from "./ascii";
import { drawDonut } from "./donut";
import { GlyphRenderer } from "./glyph-renderer";

const FRAME_SECONDS = 1 / 30;
const EXPORT_CELL = { width: 12, height: 20 };
const BLOCK_CHARACTER = /[\u2580-\u259f]/;
const NOISE_PER_SECOND = 1.4;

type View = {
  picture: Picture | null;
  settings: Settings;
  columns: number;
  rows: number;
  width: number;
  height: number;
};

function toFullBrightness(red: number, green: number, blue: number) {
  const scale = 255 / Math.max(red, green, blue, 1);
  return [red * scale, green * scale, blue * scale] as const;
}

/** Turns a photo, video, or the idle donut into characters on a canvas. */
export class AsciiScreen {
  private renderer: GlyphRenderer;
  private view: View | null = null;
  private characters: string[] = [];
  /** Noise per character: hidden above 1, scrambled until it fades to 0. */
  private noise = new Float32Array();
  /** Scales pictures down to one pixel per character. */
  private sampler = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true })!;
  private atlasKey = "";
  private needsDraw = true;
  private hasMotion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  private animation = 0;
  private lastTime = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private fontFamily: string,
  ) {
    this.renderer = new GlyphRenderer(canvas);
    this.animation = requestAnimationFrame(this.loop);
    void loadFont(`700 16px ${fontFamily}`).then(() => {
      this.atlasKey = "";
      this.needsDraw = true;
    });
  }

  stop() {
    cancelAnimationFrame(this.animation);
  }

  show(view: View) {
    const { columns, rows } = view;
    const isNewPicture = view.picture !== this.view?.picture;

    if (columns * rows !== this.noise.length || isNewPicture) {
      this.noise = new Float32Array(columns * rows);
    }
    if (isNewPicture && this.hasMotion) {
      // Rows further down start noisier, so the picture arrives from the top.
      this.noise.forEach((_, cell) => {
        const row = Math.floor(cell / columns);
        this.noise[cell] = 0.4 + row / rows + Math.random() * 0.3;
      });
    }

    this.sampler.canvas.width = columns;
    this.sampler.canvas.height = rows;
    this.view = view;
    this.fitCanvas(view);
    this.needsDraw = true;
  }

  /** Scrambles the characters around a point, given in fractions of the size. */
  disturb(x: number, y: number) {
    if (!this.view) return;
    const { columns, rows, width, height } = this.view;
    const reach = Math.min(width, height) * 0.13;

    this.noise.forEach((noise, cell) => {
      const distance = Math.hypot(
        (((cell % columns) + 0.5) / columns - x) * width,
        ((Math.floor(cell / columns) + 0.5) / rows - y) * height,
      );
      const strength = (1 - distance / reach) * (0.6 + Math.random() * 0.4);
      if (strength > noise) this.noise[cell] = strength;
    });
  }

  toText() {
    const columns = this.view?.columns ?? 1;
    const lines: string[] = [];
    for (let start = 0; start < this.characters.length; start += columns) {
      const line = this.characters.slice(start, start + columns).join("");
      lines.push(line.trimEnd());
    }
    return lines.join("\n");
  }

  toPng() {
    const { view, canvas } = this;
    if (!view) return null;

    canvas.width = view.columns * EXPORT_CELL.width;
    canvas.height = view.rows * EXPORT_CELL.height;
    this.updateAtlas(view);
    this.renderer.draw();
    const image = canvas.toDataURL("image/png");

    this.fitCanvas(view);
    this.needsDraw = true;
    return image;
  }

  private fitCanvas({ width, height }: View) {
    const density = Math.min(devicePixelRatio, 2);
    this.canvas.width = Math.round(width * density);
    this.canvas.height = Math.round(height * density);
  }

  private loop = (time: number) => {
    this.animation = requestAnimationFrame(this.loop);
    const elapsed = (time - this.lastTime) / 1000;
    if (!this.view || elapsed < FRAME_SECONDS * 0.9) return;
    this.lastTime = time;

    const { picture } = this.view;
    const isMoving = picture ? picture.isLive : this.hasMotion;
    const isNoisy = this.noise.some((noise) => noise > 0);
    if (!isMoving && !isNoisy && !this.needsDraw) return;
    this.needsDraw = false;

    this.updateAtlas(this.view);
    this.updateCells(this.view, this.hasMotion ? time / 1000 : 0);
    this.renderer.draw();

    // Capped so a reveal isn't skipped after the tab was in the background.
    const fade = Math.min(elapsed, 0.1) * NOISE_PER_SECOND;
    this.noise.forEach((noise, cell) => {
      this.noise[cell] = Math.max(0, noise - fade);
    });
  };

  private readPicture({ picture, columns, rows }: View, seconds: number) {
    if (!picture) {
      const image = new ImageData(columns, rows);
      drawDonut(image, seconds);
      return image;
    }

    const { sampler } = this;
    sampler.setTransform(
      picture.isMirrored ? -1 : 1,
      0,
      0,
      1,
      picture.isMirrored ? columns : 0,
      0,
    );
    sampler.imageSmoothingQuality = "high";
    sampler.clearRect(0, 0, columns, rows);
    sampler.drawImage(picture.element, 0, 0, columns, rows);
    return sampler.getImageData(0, 0, columns, rows);
  }

  private updateCells(view: View, seconds: number) {
    const { settings } = view;
    const image = this.readPicture(view, seconds);
    const { data } = image;
    const characters = getCharacters(settings);
    const ink = parseHex(settings.color);

    this.characters = Array.from(this.noise, (noise, cell) => {
      const offset = cell * 4;
      const red = data[offset];
      const green = data[offset + 1];
      const blue = data[offset + 2];

      let light = getLight(red, green, blue, settings);
      if (noise > 0) light = Math.max(light, Math.random() * noise);
      if (noise > 1) light = 0;

      // Alpha carries the brightness, so photo colors only keep their hue.
      const color = settings.usesPhotoColors
        ? toFullBrightness(red, green, blue)
        : ink;
      // Only photo colors need this, or noise over black would be invisible.
      const glow = settings.usesPhotoColors ? noise * 140 : 0;
      data[offset] = color[0] + glow;
      data[offset + 1] = color[1] + glow;
      data[offset + 2] = color[2] + glow;
      data[offset + 3] = 255 * light ** 0.4;

      return pickCharacter(
        light,
        noise > 0 ? Math.floor(Math.random() * characters.length) : cell,
        characters,
        settings.characters === "Words",
      );
    });

    const slots = new Map(
      getGlyphs(settings).map((glyph, slot) => [glyph, slot]),
    );
    this.renderer.setCells(
      image,
      Uint8Array.from(this.characters, (character) => slots.get(character)!),
    );
  }

  /** Redraws the character shapes when their size or set changes. */
  private updateAtlas({ settings, columns, rows }: View) {
    const glyphs = getGlyphs(settings);
    const width = Math.ceil(this.canvas.width / columns);
    const height = Math.ceil(this.canvas.height / rows);
    const key = `${width}x${height}:${glyphs.join("")}`;
    if (this.atlasKey === key) return;
    this.atlasKey = key;

    const atlas = document.createElement("canvas");
    atlas.width = width * glyphs.length;
    atlas.height = height;
    const ctx = atlas.getContext("2d")!;
    ctx.font = `700 ${height * 1.1}px ${this.fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    glyphs.forEach((glyph, slot) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(slot * width, 0, width, height);
      ctx.clip();
      ctx.translate((slot + 0.5) * width, height * 0.54);
      // Block characters should touch their neighbors.
      if (BLOCK_CHARACTER.test(glyph)) {
        ctx.scale((width / ctx.measureText(glyph).width) * 1.05, 1.1);
      }
      ctx.fillText(glyph, 0, 0);
      ctx.restore();
    });
    this.renderer.setAtlas(atlas, glyphs.length);
  }
}

function getGlyphs(settings: Settings) {
  return [...new Set([" ", ...getCharacters(settings)])];
}
