import { expect, test } from "@playwright/test";

test("every box can be typed in, and the wheel cracks a secret", async ({
  page,
}) => {
  await page.goto("/text-converter");
  const box = (name: string) =>
    page.getByRole("textbox", { name, exact: true });
  await expect(box("Hexadecimal")).toHaveValue(/^4E 6F 74 68/);

  // Hydration drops the selection that filling replaces, so try again.
  await expect(async () => {
    await box("Base64").fill("SGk=");
    await expect(box("Text")).toHaveValue("Hi", { timeout: 1000 });
  }).toPass();
  await expect(box("ROT47")).toHaveValue("w:");

  // Flipping the sixth bit of the i turns it into an m.
  const letter = page.getByRole("group", { name: "i", exact: true });
  await letter.getByRole("button", { name: "Bit 6" }).click();
  await expect(box("Text")).toHaveValue("Hm");
  // The first bit makes it something that isn't text, but the byte stays.
  const changed = page.getByRole("group", { name: "m", exact: true });
  await changed.getByRole("button", { name: "Bit 1" }).click();
  await expect(box("Hexadecimal")).toHaveValue("48 ED");

  await box("Caesar").fill("Uryyb");
  await page.getByRole("slider", { name: "Letter shift" }).fill("13");
  await expect(box("Caesar")).toHaveValue("Uryyb");
  await expect(box("Text")).toHaveValue("Hello");

  await page
    .getByRole("region", { name: "Atbash" })
    .getByRole("button", { name: "Reuse" })
    .click();
  await expect(box("Text")).toHaveValue("Svool");
  await expect(box("Atbash")).toHaveValue("Hello");
});

test("a secret gets cracked, and can be decrypted by hand", async ({
  page,
}) => {
  await page.goto("/text-converter");
  const box = (name: string) =>
    page.getByRole("textbox", { name, exact: true });
  // A click before hydration does nothing.
  await expect(async () => {
    await page.getByRole("button", { name: "Decrypt" }).click();
    await expect(box("Best guess")).toHaveValue(/^The treasure is buried/, {
      timeout: 1000,
    });
  }).toPass();

  await box("Secret").fill("Zisg zi og zmravkvg.");
  await expect(box("Best guess")).toHaveValue("Meet me at midnight.");
  await expect(box("Key")).toHaveValue("NEON");
  await expect(box("Binary")).toHaveValue("");
  await box("Key").fill("A");
  await expect(box("Vigenère")).toHaveValue("Zisg zi og zmravkvg.");
  await expect(box("Best guess")).toHaveValue("Meet me at midnight.");

  await page.getByRole("button", { name: "About Binary" }).hover();
  await expect(
    page.getByRole("tooltip", { name: /digits for every byte, each/ }),
  ).toBeVisible();

  // Both sides keep what was in them.
  await page.getByRole("button", { name: "Encrypt" }).click();
  await expect(box("Text")).toHaveValue("Nothing to see here.");
});
