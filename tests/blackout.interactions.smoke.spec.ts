import { expect, test } from "@playwright/test";

test("scanning paints points, and the map puts the visit on hold", async ({
  page,
}) => {
  await page.goto("/blackout");
  await page.getByRole("button", { name: "Alone", exact: true }).click();
  await page.getByRole("button", { name: "Power on the scanner" }).click();

  const points = page.getByText(/^[\d,]+ points in/);
  const countPoints = async () =>
    parseInt((await points.innerText()).replaceAll(",", ""));

  await page.keyboard.press("e");
  await page.waitForTimeout(1500);

  await page.keyboard.press("m");
  const back = page.getByRole("button", { name: "Back to the ground" });
  await expect(back).toBeVisible();
  // The last bit of the count arrives just after the visit stops.
  await page.waitForTimeout(400);
  const painted = await countPoints();
  expect(painted).toBeGreaterThan(1000);
  await page.keyboard.press("e");
  await page.waitForTimeout(400);
  expect(await countPoints()).toBe(painted);

  await back.click();
  await expect(back).toBeHidden();
});
