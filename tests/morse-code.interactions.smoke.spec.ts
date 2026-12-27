import { expect, test, type Page } from "@playwright/test";

const UNIT_MS = 100;

const send = async (page: Page, code: string) => {
  for (const mark of code) {
    await page.keyboard.down("Space");
    await page.clock.runFor(UNIT_MS * (mark === "-" ? 3 : 1));
    await page.keyboard.up("Space");
    await page.clock.runFor(UNIT_MS);
  }
  await page.clock.runFor(UNIT_MS * 6);
};

test("turns taps into a message with spaces", async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.goto("/morse-code");
  // Otherwise a slow computer turns dots into dashes.
  await page.clock.pauseAt(60_000);
  const message = page.getByLabel("Input message");
  // The key only works once the page has hydrated.
  await expect(async () => {
    await message.fill("E");
    await page.getByRole("button", { name: "Clear" }).click({ timeout: 500 });
  }).toPass();

  await send(page, "...");
  await send(page, "---");
  await page.clock.runFor(UNIT_MS * 20);
  await send(page, "-.-");
  await expect(message).toHaveValue("SO K");
  await expect(page.getByLabel("Encoded signal")).toContainText(
    "... --- / -.-",
  );

  // Nothing has this code, so nothing is added.
  await send(page, "......");
  await expect(message).toHaveValue("SO K");

  // The space bar still works the key after clicking a button.
  await page.getByRole("button", { name: "Transmit" }).click();
  await page.getByRole("button", { name: "Stop" }).click();
  await send(page, ".");
  await expect(message).toHaveValue("SO KE");
});
