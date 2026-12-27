import { expect, test, type Page } from "@playwright/test";

/** Counts drawn pixels in each quarter of the canvas. */
const countPixels = (page: Page) =>
  page.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
    const { width, height } = canvas;
    const { data } = canvas.getContext("2d")!.getImageData(0, 0, width, height);
    const quarters = [0, 0, 0, 0];
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] + data[i + 1] + data[i + 2] < 60) continue;
      const x = (i / 4) % width;
      const y = Math.floor(i / 4 / width);
      quarters[(x < width / 2 ? 0 : 1) + (y < height / 2 ? 0 : 2)]++;
    }
    return quarters;
  });

test("repeats a stroke around the center and undoes it", async ({ page }) => {
  await page.goto("/mandala-maker");
  const undo = page.getByRole("button", { name: "Undo" });
  await expect(undo).toBeDisabled();

  const { width, height } = page.viewportSize()!;
  await expect(async () => {
    await page.mouse.move(width / 2 + 40, height / 2 + 30);
    await page.mouse.down();
    await page.mouse.move(width / 2 + 90, height / 2 + 60, { steps: 5 });
    await page.mouse.up();
    await expect(undo).toBeEnabled({ timeout: 500 });
  }).toPass();

  const drawn = await countPixels(page);
  expect(Math.min(...drawn)).toBeGreaterThan(50);

  await page.getByRole("button", { name: "Clear" }).click();
  await expect.poll(() => countPixels(page)).toEqual([0, 0, 0, 0]);

  // Undo brings back a cleared drawing exactly as it was.
  await undo.click();
  await expect.poll(() => countPixels(page)).toEqual(drawn);

  // The drawing is only cropped, not lost, by a smaller canvas.
  await page.setViewportSize({ width: 300, height: 300 });
  await page.setViewportSize({ width, height });
  await expect.poll(() => countPixels(page)).toEqual(drawn);
});
