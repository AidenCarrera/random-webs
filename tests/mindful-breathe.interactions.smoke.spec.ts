import { expect, test } from "@playwright/test";

test("follows the box pattern and ends a timed session", async ({ page }) => {
  await page.clock.install();
  await page.goto("/mindful-breathe");
  await page.getByRole("button", { name: "Box" }).click();
  await page.getByRole("button", { name: "1 min" }).click();
  await page.getByRole("button", { name: "Tap to begin" }).click();

  for (const label of ["Inhale", "Hold", "Exhale", "Hold", "Inhale"]) {
    await expect(page.locator("main [aria-live]")).toHaveText(label);
    await page.clock.runFor(4000);
  }

  // Four 16-second breaths are the first to pass a minute.
  await page.clock.runFor(60_000);
  await expect(page.getByText("4 breaths")).toBeVisible();
});
