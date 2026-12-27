import { expect, test } from "@playwright/test";

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

test("turns an uploaded photo into text made of words", async ({ page }) => {
  await page.goto("/ascii-vision");
  await expect(page.getByRole("img", { name: /donut/i })).toBeVisible();

  await page
    .locator('input[type="file"]')
    .setInputFiles("public/apple-touch-icon.png");
  await expect(page.getByRole("img", { name: /^photo/i })).toBeVisible();

  await page.getByRole("button", { name: "Words" }).click();
  await page.getByLabel("Words to draw with").fill("HELLO");

  // The picture takes a moment to settle after it appears.
  await expect(async () => {
    await page.getByRole("button", { name: "Copy as text" }).click();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toContain("HELLOHELLO");
  }).toPass();
});

test("reports a file it cannot read", async ({ page }) => {
  await page.goto("/ascii-vision");
  await page.locator('input[type="file"]').setInputFiles("package.json");
  await expect(page.getByRole("status")).toHaveText("Can't read that file");
  await expect(page.getByRole("img", { name: /donut/i })).toBeVisible();
});
