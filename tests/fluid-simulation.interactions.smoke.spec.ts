import { expect, test, type Page } from "@playwright/test";

// Without a GPU every pixel counts.
test.use({ viewport: { width: 720, height: 540 } });

const openSettings = (page: Page) =>
  page.getByRole("button", { name: "Settings", exact: true }).click();

test("a stroke shows up in the downloaded picture", async ({ page }) => {
  await page.goto("/fluid-simulation");
  await openSettings(page);
  await page.getByRole("button", { name: "Ink" }).click();
  await page.mouse.move(300, 250);
  await page.mouse.down();
  await page.mouse.move(600, 350, { steps: 8 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Download PNG" }).click();

  const picture = page.getByRole("dialog").getByRole("img").first();
  const brightest = await picture.evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    return data.reduce(
      (max, value, i) => (i % 4 < 3 ? Math.max(max, value) : max),
      0,
    );
  });
  expect(brightest).toBeGreaterThan(120);
});
