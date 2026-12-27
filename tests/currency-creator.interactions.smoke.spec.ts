import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/currency-creator");
  // Printing starts once the page has the fonts and the portrait.
  await expect(page.getByRole("img", { name: /^A note for/ })).toBeVisible();
});

test("keeps the note in its link, hidden message included", async ({
  page,
}) => {
  await page.getByLabel("Name of the bank").fill("Mum & Co");
  await page.getByLabel("Amount").fill("1x");
  await page.getByLabel("What it pays").fill("hugs");
  await page.getByRole("button", { name: "duck" }).click();
  await page.getByRole("button", { name: "Lagoon" }).click();
  await page.getByRole("button", { name: "UV lamp" }).click();
  await page.getByLabel("Hidden message").fill("call me");
  await expect(page).toHaveURL(/#.*secret=call\+me/);

  const link = page.url();
  await page.evaluate(() => localStorage.clear());
  await page.goto("about:blank");
  await page.goto(link);
  await expect(
    page.getByRole("img", {
      name: "A note for one hug from Mum & Co, with a duck on it",
    }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Lagoon" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("engraves a photo, but nothing else, and saves the note", async ({
  page,
}) => {
  const photo = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 300;
    canvas.height = 200;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#987";
    context.fillRect(80, 40, 120, 140);
    return canvas.toDataURL().split(",")[1];
  });
  const input = page.locator('input[type="file"]');
  await input.setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("hello"),
  });
  await expect(page.getByText(/isn't a picture/)).toBeVisible();

  await input.setInputFiles({
    name: "me.png",
    mimeType: "image/png",
    buffer: Buffer.from(photo, "base64"),
  });
  await expect(page.getByRole("img", { name: /^Your photo/ })).toBeVisible();
  await expect(
    page.getByRole("img", { name: /with your photo on it$/ }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Save or share" }).click();
  const dialog = page.getByRole("dialog", { name: "Your banknote" });
  // Slow without a graphics card.
  await expect(
    dialog.getByRole("img", { name: /^Both sides/ }),
  ).toHaveJSProperty("naturalWidth", 2580, { timeout: 15_000 });
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});
