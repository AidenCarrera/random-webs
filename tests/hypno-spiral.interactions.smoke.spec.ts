import { expect, test, type Page } from "@playwright/test";

// One jump per tick, so the test does not draw every frame in between.
const passSeconds = async (page: Page, seconds: number) => {
  for (let i = 0; i < seconds; i++) await page.clock.fastForward(1000);
};

test("the hint stays until closed and settings respond", async ({ page }) => {
  await page.clock.install();
  await page.goto("/hypno-spiral");

  const hint = page.getByText("Move mouse to warp");
  await page.mouse.move(400, 300);
  await passSeconds(page, 10);
  await expect(hint).toBeVisible();
  await page.getByRole("button", { name: "Close hint" }).click();
  await expect(hint).toBeHidden();

  await page.getByRole("button", { name: "Open settings menu" }).click();

  const rings = page.getByRole("slider", { name: "Rings" });
  await expect(rings).toHaveValue("90");
  await page.mouse.move(300, 300);
  await page.mouse.wheel(0, 100);
  await expect(rings).toHaveValue("94");

  const picker = page.getByLabel("Pick a color");
  await picker.fill("#ff8800");
  await page.getByRole("button", { name: "Shuffle" }).click();
  await expect(picker).toHaveValue("#ff8800");
});
