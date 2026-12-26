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

test("writes reactions down in the notebook", async ({ page }) => {
  await page.getByRole("button", { name: "Clear" }).click();
  await page.keyboard.press("2");
  const pour = async () => {
    await page.mouse.move(400, 300);
    await page.mouse.down();
    await page.waitForTimeout(300);
    await page.mouse.up();
  };
  await pour();
  await page.keyboard.press("4");
  await pour();
  await expect(page.getByRole("status")).toContainText("New land");

  await page.reload();
  await page.getByRole("button", { name: /Notebook: [1-9]/ }).click();
  const notebook = page.getByRole("region", { name: "Notebook" });
  await expect(notebook.getByText("New land")).toBeVisible();
  await expect(notebook.getByText("Not found yet").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(notebook).toHaveCount(0);
});

test("previews a picture before saving it", async ({ page }) => {
  await page.getByRole("button", { name: "Download PNG" }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("img", { name: "Export preview" }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await dialog.getByRole("link", { name: "Download PNG" }).click();
  expect((await download).suggestedFilename()).toBe("falling-sand.png");
});
