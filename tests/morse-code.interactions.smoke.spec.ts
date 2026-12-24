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
  await page.clock.install();
  await page.goto("/morse-code");
  const message = page.getByLabel("Input message");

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

test("turns the speed knob by dragging", async ({ page }) => {
  await page.goto("/morse-code");
  const speed = page.getByRole("slider", { name: "Speed" });
  await expect(speed).toHaveValue("12");

  await expect(async () => {
    await page.getByText("12 wpm").hover();
    const box = (await page.getByText("12 wpm").boundingBox())!;
    const y = box.y - box.height;
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, y - 80, { steps: 4 });
    await page.mouse.up();
    await expect(speed).toHaveValue("22", { timeout: 500 });
  }).toPass();
});
