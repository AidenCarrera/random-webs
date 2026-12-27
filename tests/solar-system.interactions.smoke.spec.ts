import { expect, test } from "@playwright/test";

// Without a graphics card, the whole scene gets drawn by the processor.
test.use({ viewport: { width: 900, height: 600 } });

test("deletes a planet, brings it back, and shares it", async ({ page }) => {
  await page.goto("/solar-system");
  await page
    .getByRole("navigation", { name: "Star and planets" })
    .getByRole("button", { name: "Mars" })
    .click();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("7 planets")).toBeVisible();
  // The address holds the system, so a link opens the same one.
  await expect(page).toHaveURL(/#[\w-]+$/);
  const link = page.url();

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("8 planets")).toBeVisible();
  await expect(page).not.toHaveURL(/#/);

  await page.goto("about:blank");
  await page.goto(link);
  await expect(page.getByText("7 planets")).toBeVisible();
});
