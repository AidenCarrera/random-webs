import { expect, test } from "@playwright/test";

// Without a GPU every pixel counts.
test.use({ viewport: { width: 720, height: 540 } });

test("spells a typed word and drops it", async ({ page }) => {
  await page.goto("/shatter");
  const header = page.locator("main header");

  await page.getByRole("button", { name: "Spell a word" }).click();
  const word = page.getByRole("textbox", { name: "Word to spell" });
  await expect(word).toBeFocused();
  // Keys that would turn the camera or drop the cubes anywhere else.
  await word.fill("");
  await word.pressSequentially("was d");
  await expect(header).toContainText("was d");

  await page.getByRole("button", { name: "Drop" }).click();
  await expect(header).toContainText("Dropped");

  await page.getByRole("button", { name: "Heart" }).click();
  await expect(header).toContainText("Heart");
  await expect(word).toBeHidden();

  await page.keyboard.press("2");
  await expect(header).toContainText("Block");
});
