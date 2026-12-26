import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/boids-simulator");
});

test("changes the flock and remembers it", async ({ page }) => {
  const population = page.getByRole("slider", { name: "Population" });
  await expect(population).toHaveValue("1000");
  await page.getByRole("button", { name: "Relaxed" }).click();
  await expect(population).toHaveValue("800");
  await page.getByRole("checkbox", { name: "Stats" }).check();
  await page.getByRole("checkbox", { name: "Hawk" }).check();

  const stats = page.getByLabel("Stats", { exact: true }).locator("dd");
  await expect(stats.first()).toHaveText("800");
  // Seeing further means more neighbors.
  await page.getByRole("slider", { name: "Vision" }).fill("24");
  await expect
    .poll(async () => Number(await stats.nth(1).innerText()))
    .toBeLessThan(12);
  await page.getByRole("slider", { name: "Vision" }).fill("140");
  await expect
    .poll(async () => Number(await stats.nth(1).innerText()))
    .toBeGreaterThan(20);

  await page.reload();
  await expect(population).toHaveValue("800");
  await expect(page.getByRole("checkbox", { name: "Hawk" })).toBeChecked();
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

  test("keeps the controls in a drawer and the flock small", async ({
    page,
  }) => {
    const population = page.getByRole("slider", { name: "Population" });
    await expect(population).toBeHidden();
    await page.getByRole("button", { name: "Open controls" }).click();
    await expect(population).toBeVisible();
    await expect(population).toHaveValue("600");
    await expect(population).toHaveAttribute("max", "1500");
  });
});
