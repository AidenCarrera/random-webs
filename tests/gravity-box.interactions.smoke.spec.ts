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
});
