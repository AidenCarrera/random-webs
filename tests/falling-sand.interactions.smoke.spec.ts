import { expect, test, type Page } from "@playwright/test";

/** How much of the world has the color of water. */
const countBlue = (page: Page) =>
  page
    .locator("canvas")
    .first()
    .evaluate((element) => {
      const canvas = element as HTMLCanvasElement;
      const context = canvas.getContext("2d")!;
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 2] > 190 && data[i] < 100) count++;
      }
      return count;
    });

test.beforeEach(async ({ page }) => {
  await page.goto("/falling-sand");
});

test("pours for as long as the pointer is down", async ({ page }) => {
  await page.getByRole("button", { name: "Clear" }).click();
  await expect.poll(() => countBlue(page)).toBe(0);

  await page.keyboard.press("2");
  await expect(page.getByRole("button", { name: "Water" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.mouse.move(400, 200);
  await page.mouse.down();
  await expect.poll(() => countBlue(page)).toBeGreaterThan(300);
  await page.mouse.up();
});

test("saves a world, and goes back to it", async ({ page }) => {
  await page.getByRole("button", { name: "Scenes" }).click();
  await page.getByRole("button", { name: "Aquarium" }).click();
  await expect.poll(() => countBlue(page)).toBeGreaterThan(3000);

  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");
  await page.getByRole("button", { name: "Clear" }).click();
  await expect.poll(() => countBlue(page)).toBe(0);
  await page.getByRole("button", { name: "Go back to the save" }).click();
  await expect.poll(() => countBlue(page)).toBeGreaterThan(3000);
});
