import { expect, test } from "@playwright/test";

// The console is drawn without a GPU here, so a small one is much faster.
test.use({ viewport: { width: 360, height: 560 } });

test("feeds the pet, remembers it, and starts a game with a tap", async ({
  page,
}) => {
  await page.goto("/style-pet");
  const status = page.getByRole("status");
  // Skips the start, which also shows that the page has hydrated.
  await expect(status).toHaveText("STYLE PET");
  await page.keyboard.press("x");
  await expect(status).toHaveText(/feed 70$/);
  await page.keyboard.press("x");
  await expect(status).toContainText("XP");

  await page.reload();
  await expect(status).toHaveText("STYLE PET");
  await page.keyboard.press("x");
  await expect(status).toHaveText(/feed 9\d$/);

  // The second game, on the screen of the 3D console.
  await page.keyboard.press("z");
  await expect(status).toHaveText("STYLE PET");
  const { width, height } = page.viewportSize()!;
  await page.mouse.click(width * 0.65, height * 0.2);
  await expect(status).toHaveText("TOWER, score 0");
});
