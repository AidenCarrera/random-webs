import { readFile } from "node:fs/promises";

import { expect, test, type Page } from "@playwright/test";

/** The color on screen at a place on the canvas, from 0 to 1 on each axis. */
const readColor = (page: Page, x: number, y: number) =>
  page
    .getByRole("application")
    .locator("canvas")
    .evaluate(
      (canvas: HTMLCanvasElement, [x, y]) => {
        const at = [canvas.width * x, canvas.height * y].map(Math.floor);
        const context = canvas.getContext("2d")!;
        const [r, g, b, a] = context.getImageData(at[0], at[1], 1, 1).data;
        return `${r},${g},${b},${a}`;
      },
      [x, y],
    );

const expectColor = (page: Page, x: number, y: number, color: string) =>
  expect.poll(() => readColor(page, x, y)).toBe(color);

/** See-through, so the paper shows. */
const PAPER = "0,0,0,0";
const RED = "172,50,50,255";

test("a drawing survives undo, resizing, and a reload", async ({ page }) => {
  await page.goto("/pixel-art");
  await page.getByRole("button", { name: "#ac3232" }).click();
  await page.getByRole("button", { name: "mirror" }).click();

  const box = (await page.getByRole("application").boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.1);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.6);
  await page.mouse.up();
  await expectColor(page, 0.1, 0.3, RED);
  await expectColor(page, 0.9, 0.3, RED);

  await page.keyboard.press("Control+z");
  await expectColor(page, 0.1, 0.3, PAPER);
  await page.keyboard.press("Control+y");
  await expectColor(page, 0.1, 0.3, RED);

  await page.getByRole("button", { name: "16x16" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Pixel Studio 16",
  );
  await expectColor(page, 0.1, 0.3, RED);

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Pixel Studio 16",
  );
  await expectColor(page, 0.1, 0.3, RED);
});

test("undoing in the middle of a stroke leaves the drawing intact", async ({
  page,
}) => {
  await page.goto("/pixel-art");
  await page.getByRole("application").click();
  await page.getByRole("button", { name: "16x16" }).click();

  const box = (await page.getByRole("application").boundingBox())!;
  await page.mouse.move(box.x + 9, box.y + 9);
  await page.mouse.down();
  await page.mouse.move(box.x + 99, box.y + 9);
  await page.keyboard.press("Control+z");
  await page.mouse.up();

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Pixel Studio 32",
  );
  await expectColor(page, 0.05, 0.05, PAPER);
  await expect
    .poll(() => page.evaluate(() => localStorage["pixel-art-drawing"]))
    .toContain('"size":32');
});

test("draws with the keyboard", async ({ page }) => {
  await page.goto("/pixel-art");
  await page.getByRole("button", { name: "#ac3232" }).click();
  await page.getByRole("application").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Space");
  await expectColor(page, 15.5 / 32, 16.5 / 32, RED);
});

/** The top left pixel of every frame of a saved picture, as RGBA. */
const readCorners = (page: Page, file: Buffer, type: string) =>
  page.evaluate(
    async ([base64, type]) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const decoder = new ImageDecoder({ data: bytes, type });
      await decoder.tracks.ready;
      const corners: string[] = [];
      const count = decoder.tracks.selectedTrack!.frameCount;
      for (let frameIndex = 0; frameIndex < count; frameIndex++) {
        const { image } = await decoder.decode({ frameIndex });
        const context = new OffscreenCanvas(1, 1).getContext("2d")!;
        context.drawImage(image, 0, 0);
        corners.push(context.getImageData(0, 0, 1, 1).data.join());
      }
      return corners;
    },
    [file.toString("base64"), type],
  );

const saveGif = async (page: Page) => {
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save GIF" }).click();
  return readCorners(
    page,
    await readFile(await (await download).path()),
    "image/gif",
  );
};

test("paper and playback end up in the GIF", async ({ page }) => {
  await page.goto("/pixel-art");
  await page.getByRole("application").click();
  for (let frame = 0; frame < 3; frame++) {
    await page.getByRole("button", { name: "Add a frame" }).click();
  }
  // See-through unless you choose another paper.
  expect(await saveGif(page)).toEqual(Array(4).fill(PAPER));
  await page.getByRole("button", { name: "Night paper" }).click();
  expect(await saveGif(page)).toEqual(Array(4).fill("29,43,83,255"));

  await page.getByRole("button", { name: "Clear paper" }).click();
  await page.getByRole("button", { name: "Bounce" }).click();
  expect(await saveGif(page)).toEqual(Array(6).fill(PAPER));
});
