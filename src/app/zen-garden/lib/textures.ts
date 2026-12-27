import {
  CanvasTexture,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
} from "three";

import { between, createRandom } from "./random";

const NOISE_SIZE = 256;
const SHADE_SIZE = 1024;

/** Four channels of plain noise. */
export function createNoise() {
  const random = createRandom(7);
  const pixels = Uint8Array.from({ length: NOISE_SIZE ** 2 * 4 }, () =>
    Math.floor(random() * 256),
  );
  const texture = new DataTexture(pixels, NOISE_SIZE, NOISE_SIZE, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** The shadow of leafy branches overhead, which repeats without a seam. */
export function createShade() {
  const random = createRandom(21);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SHADE_SIZE;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "white";
  context.fillRect(0, 0, SHADE_SIZE, SHADE_SIZE);
  context.fillStyle = context.strokeStyle = "black";

  /** Draws the same shape past every edge it could cross. */
  const repeat = (draw: () => void) => {
    for (const x of [-SHADE_SIZE, 0, SHADE_SIZE]) {
      for (const y of [-SHADE_SIZE, 0, SHADE_SIZE]) {
        context.save();
        context.translate(x, y);
        draw();
        context.restore();
      }
    }
  };

  for (let branch = 0; branch < 9; branch += 1) {
    let x = random() * SHADE_SIZE;
    let y = random() * SHADE_SIZE;
    let angle = random() * Math.PI * 2;
    for (let twig = 0; twig < 16; twig += 1) {
      const [startX, startY] = [x, y];
      angle += between(random, -0.35, 0.35);
      x += Math.cos(angle) * 26;
      y += Math.sin(angle) * 26;
      const leaves = Array.from({ length: 5 }, () => ({
        x: x + between(random, -42, 42),
        y: y + between(random, -42, 42),
        length: between(random, 13, 25),
        angle: angle + between(random, -1.1, 1.1),
      }));
      repeat(() => {
        context.lineWidth = 5;
        context.beginPath();
        context.moveTo(startX, startY);
        context.lineTo(x, y);
        context.stroke();
        for (const leaf of leaves) {
          context.beginPath();
          context.ellipse(
            leaf.x,
            leaf.y,
            leaf.length,
            leaf.length * 0.42,
            leaf.angle,
            0,
            Math.PI * 2,
          );
          context.fill();
        }
      });
    }
  }

  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}
