export const FACE_WIDTH = 640;
export const FACE_HEIGHT = 775;

const SIZE = FACE_WIDTH * FACE_HEIGHT;
/** How far around itself each spot looks to find its contrast. */
const CONTRAST_RADIUS = 44;
const FORM_RADIUS = 9;

/** Averages each spot with its neighbors, first in rows, then in columns. */
function blur(values: Float32Array, radius: number) {
  let source = values;
  for (const [step, count, lines, lineStep] of [
    [1, FACE_WIDTH, FACE_HEIGHT, FACE_WIDTH],
    [FACE_WIDTH, FACE_HEIGHT, FACE_WIDTH, 1],
  ]) {
    const result = new Float32Array(SIZE);
    for (let line = 0; line < lines; line++) {
      const start = line * lineStep;
      const read = (index: number) =>
        source[start + Math.min(count - 1, Math.max(0, index)) * step];
      let sum = 0;
      for (let index = -radius; index <= radius; index++) sum += read(index);
      for (let index = 0; index < count; index++) {
        result[start + index * step] = sum / (radius * 2 + 1);
        sum += read(index + radius + 1) - read(index - radius);
      }
    }
    source = result;
  }
  return source;
}

/**
 * Turns pixels into what the engraver needs: tone in red, the rounded form that
 * bends the lines in green, and where there is anything to engrave in alpha.
 */
export function toFaceMap(pixels: Uint8ClampedArray) {
  const light = new Float32Array(SIZE);
  const visible: number[] = [];
  for (let index = 0; index < SIZE; index++) {
    const at = index * 4;
    light[index] =
      (pixels[at] * 0.299 + pixels[at + 1] * 0.587 + pixels[at + 2] * 0.114) /
      255;
    if (index % 7 === 0 && pixels[at + 3] > 128) visible.push(light[index]);
  }
  visible.sort((a, b) => a - b);
  const low = visible[Math.floor(visible.length * 0.02)] ?? 0;
  const high = visible[Math.floor(visible.length * 0.98)] ?? 1;
  const range = Math.max(0.05, high - low);
  for (let index = 0; index < SIZE; index++) {
    light[index] = Math.min(1, Math.max(0, (light[index] - low) / range));
  }

  const around = blur(light, CONTRAST_RADIUS);
  const form = blur(light, FORM_RADIUS);
  const map = new Uint8Array(SIZE * 4);
  for (let index = 0; index < SIZE; index++) {
    const at = index * 4;
    const detail = (light[index] - around[index]) * 1.25;
    // Uint8Array wraps around instead of clamping.
    map[at] = Math.min(255, Math.max(0, (detail + around[index]) * 255));
    map[at + 1] = form[index] * 255;
    map[at + 3] = pixels[at + 3];
  }
  return map;
}

/** Where a photo sits in its oval: its middle from 0 to 1, and its zoom. */
export type Crop = { x: number; y: number; zoom: number };

export const FIRST_CROP: Crop = { x: 0.5, y: 0.42, zoom: 1 };

export function drawFace(
  context: CanvasRenderingContext2D,
  image: ImageBitmap,
  crop: Crop | null,
) {
  const { width, height } = context.canvas;
  context.clearRect(0, 0, width, height);
  if (!crop) {
    context.drawImage(image, 0, 0, width, height);
    return;
  }
  const scale =
    Math.max(width / image.width, height / image.height) * crop.zoom;
  const place = (size: number, room: number, middle: number) =>
    (room - size * scale) * middle;
  context.drawImage(
    image,
    place(image.width, width, crop.x),
    place(image.height, height, crop.y),
    image.width * scale,
    image.height * scale,
  );
}

/** Fades a photo out towards an oval, like portraits on old notes. */
export function fadeToOval(pixels: Uint8ClampedArray) {
  for (let y = 0; y < FACE_HEIGHT; y++) {
    for (let x = 0; x < FACE_WIDTH; x++) {
      const distance = Math.hypot(
        x / FACE_WIDTH - 0.5,
        (y / FACE_HEIGHT - 0.5) * 1.04,
      );
      const inside = Math.min(1, Math.max(0, (0.48 - distance) / 0.07));
      pixels[(y * FACE_WIDTH + x) * 4 + 3] *= inside;
    }
  }
}
