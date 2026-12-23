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

  test("holds chords after release", async ({ page }) => {
    const pressed = page.locator("[data-pad][aria-pressed=true]");
    const sounding = page.locator("[data-pad][data-sounding=true]");

    await page.getByRole("button", { name: "Chord", exact: true }).click();
    await page.getByRole("button", { name: "Hold", exact: true }).click();
    await page.keyboard.press("1");
    await expect(pressed).toHaveCount(1);
    await expect(sounding).toHaveText([/^C4/, /^E4/, /^G4/]);

    await page.getByRole("button", { name: "Hold", exact: true }).click();
    await expect(sounding).toHaveCount(0);
  });

  test("relabels the pads for the scale, key, octave, and grid", async ({
    page,
  }) => {
    const pads = page.locator("[data-pad]");
    const thirdPad = page.locator("[data-pad='2']");

    await page.getByRole("button", { name: "Minor", exact: true }).click();
    await expect(thirdPad).toHaveAccessibleName("Eb4");
    await page.getByRole("combobox", { name: "Key" }).selectOption("D");
    await expect(thirdPad).toHaveAccessibleName("F4");

    await page.getByRole("button", { name: "More settings" }).click();
    await page.getByRole("button", { name: "Octave up" }).click();
    await expect(thirdPad).toHaveAccessibleName("F5");
    await page.getByRole("button", { name: "3×3" }).click();
    await expect(pads).toHaveCount(9);
  });

  test("sets the tempo from taps", async ({ page }) => {
    const button = page.getByRole("button", { name: "Tap tempo" });
    await button.press("Enter");
    await expect(button).toHaveAttribute("title", "Tap tempo (120 BPM)");
    await button.press("Enter");
    await expect(button).not.toHaveAttribute("title", "Tap tempo (120 BPM)");
  });
});
