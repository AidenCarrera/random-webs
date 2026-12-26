import { expect, test } from "@playwright/test";

test("sends words and a photo away for good", async ({ page }) => {
  await page.goto("/send-to-void");
  const message = page.getByRole("textbox", { name: "Your message" });
  const send = page.getByRole("button", { name: /shred/i });
  await expect(send).toBeDisabled();

  await message.fill("Monday 👋");
  await message.press("Shift+Enter");
  await expect(message).toHaveValue("Monday 👋\n");
  await page
    .getByLabel("Add a photo")
    .setInputFiles("public/apple-touch-icon.png");
  await expect(page.getByAltText("Your attachment")).toBeVisible();

  await message.press("Enter");
  await expect(send).toBeDisabled();
  await expect(page.getByText("Message shredded.")).toBeVisible({
    timeout: 25_000,
  });
  await expect(message).toHaveValue("");
  await expect(page.getByAltText("Your attachment")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Save a GIF of it" }),
  ).toBeEnabled();
});
