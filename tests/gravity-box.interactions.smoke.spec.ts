import { expect, test } from "@playwright/test";

test.describe("gravity box interactions", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/gravity-box", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("slider", { name: "Gravity" })).toBeVisible();
    await page.waitForTimeout(500);
  });

  test("steers gravity with the arrow keys and the dial", async ({ page }) => {
    const dial = page.getByRole("slider", { name: "Gravity" });
    await expect(dial).toHaveAttribute("aria-valuetext", "100% down");

    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    await expect(dial).toHaveAttribute("aria-valuetext", "None");
    await page.keyboard.press("ArrowLeft");
    await expect(dial).toHaveAttribute("aria-valuetext", "50% left");

    const { width, height } = (await dial.boundingBox())!;
    await dial.click({ position: { x: width - 2, y: height / 2 } });
    await expect(dial).toHaveAttribute("aria-valuetext", /^1\d\d% right$/);
    await dial.dblclick();
    await expect(dial).toHaveAttribute("aria-valuetext", "100% down");
  });

  test("resizes the box by dragging a wall", async ({ page }) => {
    const slider = page.getByRole("slider", { name: "Width" });
    const canvas = (await page.locator("canvas").boundingBox())!;
    const toolbar = (await slider.boundingBox())!;
    const width = Number(await slider.inputValue());

    // The box is centered, so its right wall starts half its width away.
    const x = canvas.width / 2 + width / 2 + 8;
    const y = (toolbar.y + toolbar.height + canvas.height) / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 100, y, { steps: 4 });
    await page.mouse.up();
    await expect(slider).toHaveValue(String(width - 200));
  });

  test("changes settings and resets them", async ({ page }) => {
    await page.getByRole("button", { name: "Settings" }).click();
    const panel = page.getByRole("region", { name: "Settings" });
    const bounce = panel.getByRole("slider", { name: "Bounce" });
    const circle = panel.getByRole("button", { name: "circle", exact: true });
    const square = panel.getByRole("button", { name: "square", exact: true });

    await circle.click();
    await expect(circle).toHaveAttribute("aria-pressed", "false");
    // The last kind stays on, so there is always something to add.
    await square.click();
    await expect(square).toHaveAttribute("aria-pressed", "true");

    // Arrow keys on a slider move the slider, not gravity.
    await bounce.press("ArrowLeft");
    await expect(bounce).toHaveValue("85");
    await expect(page.getByRole("slider", { name: "Gravity" })).toHaveAttribute(
      "aria-valuetext",
      "100% down",
    );

    await panel.getByRole("button", { name: "Reset" }).click();
    await expect(bounce).toHaveValue("90");
    await expect(circle).toHaveAttribute("aria-pressed", "true");
  });
});
