import { expect, test } from "@playwright/test";

// Sound itself isn't covered, since headless Chromium never starts playing it.
test.describe("pad synth interactions", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/pad-synth", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: "PAD SYNTH" }),
    ).toBeVisible();
    await page.waitForTimeout(500);
  });

  test("plays pads with the keyboard and by gliding", async ({ page }) => {
    const pressed = page.locator("[data-pad][aria-pressed=true]");

    await page.keyboard.down("q");
    await expect(pressed).toHaveText(/^G4/);
    await page.keyboard.up("q");
    await expect(pressed).toHaveCount(0);

    await page.locator("[data-pad='1']").focus();
    await page.keyboard.down("Enter");
    await expect(pressed).toHaveText(/^D4/);
    await page.keyboard.up("Enter");
    await expect(pressed).toHaveCount(0);

    await page.locator("[data-pad='0']").hover();
    await page.mouse.down();
    await expect(pressed).toHaveText(/^C4/);
    await page.locator("[data-pad='5']").hover();
    await expect(pressed).toHaveText(/^A4/);
    await page.mouse.up();
    await expect(pressed).toHaveCount(0);
  });
});
