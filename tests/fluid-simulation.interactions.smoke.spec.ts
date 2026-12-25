import { expect, test, type Page } from "@playwright/test";

// Without a GPU every pixel counts.
test.use({ viewport: { width: 720, height: 540 } });

const openSettings = (page: Page) =>
  page.getByRole("button", { name: "Settings", exact: true }).click();

test("shortcuts and the wheel work the tools", async ({ page }) => {
  await page.goto("/fluid-simulation");
  const tools = page.getByRole("toolbar", { name: "Tools" });
  await expect(tools.getByRole("button", { name: "Stir" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.keyboard.press("3");
  await expect(tools.getByRole("button", { name: "Pull" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // A clicked button must not swallow the space bar.
  await tools.getByRole("button", { name: "Spin" }).click();
  await page.keyboard.press("Space");
  const freeze = tools.getByRole("button", { name: "Freeze" });
  await expect(freeze).toHaveAttribute("aria-pressed", "true");
  await freeze.click();
  await expect(freeze).toHaveAttribute("aria-pressed", "false");

  await openSettings(page);
  const size = page.getByRole("slider", { name: "Brush size" });
  await expect(size).toHaveValue("35");
  await page.mouse.move(300, 300);
  await page.mouse.wheel(0, -100);
  await expect(size).toHaveValue("40");
});

test("settings and the closed hint survive a reload", async ({ page }) => {
  await page.goto("/fluid-simulation");
  await page.getByRole("button", { name: "Close hint" }).click();
  await page.getByRole("button", { name: "Mute music" }).click();
  await page.getByRole("button", { name: "5×" }).click();
  await openSettings(page);
  await page.getByRole("button", { name: "Fire" }).click();
  await page.getByRole("button", { name: "Ink" }).click();
  await page.getByRole("slider", { name: "Force" }).fill("80");
  const autoStir = page.getByRole("checkbox", { name: "Auto-stir" });
  await expect(autoStir).not.toBeChecked();
  await autoStir.check();

  await page.reload();
  await expect(page.getByRole("button", { name: "5×" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await openSettings(page);
  for (const name of ["Fire", "Ink"]) {
    await expect(page.getByRole("button", { name })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
  await expect(page.getByRole("slider", { name: "Force" })).toHaveValue("80");
  await expect(autoStir).toBeChecked();
  await expect(page.getByRole("button", { name: "Play music" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Close hint" })).toBeHidden();
});

test("randomize changes the fluid, but not the music or symmetry", async ({
  page,
}) => {
  await page.goto("/fluid-simulation");
  await page.getByRole("button", { name: "3×" }).click();
  await openSettings(page);
  // Picks the last of everything. Any earlier, and React's own keys clash.
  await page.evaluate(() => {
    Math.random = () => 0.999;
  });
  await page.getByRole("button", { name: "Randomize" }).click();

  for (const name of ["Monochrome", "Ink"]) {
    await expect(page.getByRole("button", { name })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
  for (const name of ["Brush size", "Force", "Swirl", "Particles"]) {
    await expect(page.getByRole("slider", { name })).toHaveValue("100");
  }
  await expect(page.getByRole("checkbox", { name: "Auto-stir" })).toBeChecked();
  await expect(page.getByRole("button", { name: "Mute music" })).toBeVisible();

  // The open panel hides the tools on a screen this small.
  await openSettings(page);
  await expect(page.getByRole("button", { name: "3×" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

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
