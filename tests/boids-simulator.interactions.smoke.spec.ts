import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/boids-simulator");
});

test("draws and erases walls, pauses, and saves a picture", async ({
  page,
}) => {
  const clear = page.getByRole("button", { name: "Clear walls" });
  const drag = async () => {
    await page.mouse.move(200, 200);
    await page.mouse.down();
    await page.mouse.move(400, 300, { steps: 5 });
    await page.mouse.up();
  };
  await expect(clear).toBeDisabled();
  await page.getByRole("button", { name: "Wall", exact: true }).click();
  await drag();
  await clear.click();
  await expect(clear).toBeDisabled();

  await drag();
  await expect(clear).toBeEnabled();
  await page.getByRole("button", { name: "Erase" }).click();
  await drag();
  await expect(clear).toBeDisabled();

  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();

  await page.getByRole("button", { name: "Download PNG" }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("img", { name: "Export preview" }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await dialog.getByRole("link", { name: "Download PNG" }).click();
  expect((await download).suggestedFilename()).toBe("boids.png");
});

test.describe("on a phone", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
});
