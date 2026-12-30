import { expect, test } from "@playwright/test";

test("a pulse lights up the room, and pausing holds the visit", async ({
  page,
}) => {
  await page.goto("/blackout");
  await page.getByRole("button", { name: "Alone", exact: true }).click();
  await page.getByRole("button", { name: "Power on the scanner" }).click();

  const canvas = page.getByRole("img", { name: "A dark museum" });
  const resume = page.getByRole("button", { name: "Resume" });
  // The more there is to see, the bigger the picture.
  const measureView = async () => (await canvas.screenshot()).length;
  const dark = await measureView();

  await page.keyboard.press("p");
  await expect(resume).toBeVisible();
  await page.keyboard.press("e");
  await resume.click();
  await expect(resume).toBeHidden();
  await page.waitForTimeout(500);
  expect(await measureView()).toBeLessThan(dark * 1.5);

  await page.keyboard.press("e");
  await expect.poll(measureView).toBeGreaterThan(dark * 2);
});
