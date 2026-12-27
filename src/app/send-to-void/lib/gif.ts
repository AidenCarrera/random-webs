import { getFlare } from "./fall";
import { Renderer, type Scene } from "./renderer";
import { DISK_LOOP_SECONDS, FALL_SECONDS } from "./shaders";
import type { Sheet } from "./sheet";

const SIZE = 420;
const HOLD_SECONDS = 0.6;
const TOTAL_SECONDS = HOLD_SECONDS + FALL_SECONDS + 0.6;
// GIFs count time in hundredths of a second.
const FRAME_SECONDS = 0.06;
const FRAMES = Math.round(TOTAL_SECONDS / FRAME_SECONDS);
const DETAIL = 2;

/** The size of a square around the hole that has the whole message in it. */
function getFrameSize({ center, radius }: Scene, { scraps }: Sheet) {
  let reach = radius * 3.8;
  for (let index = 0; index < scraps.length; index += 5) {
    reach = Math.max(
      reach,
      Math.abs(scraps[index] - center.x),
      Math.abs(scraps[index + 1] - center.y),
    );
  }
  return reach * 2.12;
}

/** The message falling in, over and over. */
export async function createGif(scene: Scene, sheet: Sheet) {
  const { GIFEncoder, applyPalette, quantize } = await import("gifenc");
  const renderer = new Renderer(document.createElement("canvas"));
  try {
    const size = getFrameSize(scene, sheet);
    const left = scene.center.x - size / 2;
    const top = scene.center.y - size / 2;
    renderer.resize(size, size, (SIZE * DETAIL) / size);

    const scraps = sheet.scraps.map((value, index) => {
      const part = index % 5;
      return part === 0 ? value - left : part === 1 ? value - top : value;
    });
    renderer.setSheet({ ...sheet, scraps });

    const picture = document.createElement("canvas");
    picture.width = picture.height = SIZE;
    const context = picture.getContext("2d", { willReadFrequently: true })!;
    const gif = GIFEncoder();
    for (let frame = 0; frame < FRAMES; frame++) {
      const progress = frame / FRAMES;
      const fallSeconds = progress * TOTAL_SECONDS - HOLD_SECONDS;
      renderer.draw({
        ...scene,
        center: { x: size / 2, y: size / 2 },
        time: scene.time + progress * DISK_LOOP_SECONDS,
        fallSeconds,
        flare: getFlare(fallSeconds),
      });
      context.drawImage(renderer.canvas, 0, 0, SIZE, SIZE);
      const { data } = context.getImageData(0, 0, SIZE, SIZE);
      const palette = quantize(data, 256, { format: "rgb565" });
      gif.writeFrame(applyPalette(data, palette, "rgb565"), SIZE, SIZE, {
        palette,
        delay: FRAME_SECONDS * 1000,
      });
      // Lets the page draw in between.
      await new Promise((resolve) => setTimeout(resolve));
    }
    gif.finish();
    return new Blob([gif.bytes().slice()], { type: "image/gif" });
  } finally {
    renderer.dispose();
  }
}
