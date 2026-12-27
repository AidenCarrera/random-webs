import { expect, test } from "@playwright/test";

test("builds a maze and solves it", async ({ page }) => {
  await page.goto("/maze-generator");
  await page.getByRole("button", { name: "Skip ahead" }).click();
  await page.getByRole("button", { name: "A*" }).click();
  await expect(page.getByText(/The way out takes \d+ steps/)).toBeVisible();
});

test("keeps custom colors after a reload", async ({ page }) => {
  await page.goto("/maze-generator");
  const walls = page.getByLabel("Wall color");
  await walls.fill("#ffd700");
  // Light walls turn the page dark.
  await expect(page.locator("main")).toHaveAttribute("data-dark");

  await page.reload();
  await expect(walls).toHaveValue("#ffd700");
});
