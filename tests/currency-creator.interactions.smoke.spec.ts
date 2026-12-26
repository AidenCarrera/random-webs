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

test("switches the UV lamp on and off", async ({ page }) => {
  const lamp = page.getByRole("button", { name: "UV lamp" });
  await lamp.click();
  await expect(page.getByLabel("Hidden message")).toHaveValue("olo was here");
  await lamp.click();
  await expect(lamp).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByLabel("Name of the bank")).toHaveValue("Bank of Olo");
});

test("reshapes the pattern, whatever the bank is called", async ({ page }) => {
  await page.getByLabel("Petals").press("ArrowRight");
  await page.getByLabel("Waves").press("Home");
  await page.getByLabel("Name of the bank").fill("localhost");
  await expect(page).toHaveURL(/#bank=localhost&petals=10&waves=0$/);

  await page.getByRole("button", { name: "New pattern" }).click();
  await expect(page).toHaveURL(/#bank=localhost&.*plate=\d+$/);
  await expect(page.getByLabel("Name of the bank")).toHaveValue("localhost");
});

test("zooms in on a tap, but not after a drag", async ({ page }) => {
  const note = page.getByRole("img", { name: /^A note for/ });
  const { x, y, width, height } = (await note.boundingBox())!;
  // Bare page, until the note is close enough to cover it.
  const corner = async () => {
    const clip = { x: x + 4, y: y + height - 12, width: 8, height: 8 };
    return (await page.screenshot({ clip })).toString("base64");
  };
  const bare = await corner();
  const [middleX, middleY] = [x + width / 2, y + height / 2];

  await page.mouse.move(middleX, middleY);
  await page.mouse.down();
  await page.mouse.move(middleX + 80, middleY, { steps: 4 });
  await page.mouse.up();
  // Long enough for a zoom to have reached the corner.
  await page.waitForTimeout(600);
  expect(await corner()).toBe(bare);

  await page.mouse.click(middleX, middleY);
  await expect.poll(corner).not.toBe(bare);
  await page.mouse.click(middleX, middleY);
  await expect.poll(corner).toBe(bare);
});

test("engraves a photo and saves the note", async ({ page }) => {
  const photo = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 300;
    canvas.height = 200;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#987";
    context.fillRect(80, 40, 120, 140);
    return canvas.toDataURL().split(",")[1];
  });
  await page.locator('input[type="file"]').setInputFiles({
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

test("says so when a file isn't a picture", async ({ page }) => {
  await page.locator('input[type="file"]').setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("hello"),
  });
  await expect(page.getByText(/isn't a picture/)).toBeVisible();
});
