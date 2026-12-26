import { expect, test } from "@playwright/test";

test("the forecast follows what falls", async ({ page }) => {
  await page.goto("/emoji-rain");
  const forecast = page.getByRole("heading");
  const choose = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();

  await choose("love");
  await expect(forecast).toHaveText("Cloudy with a chance of love");

  await page.getByLabel("Mix").check();
  await choose("food");
  await expect(forecast).toHaveText("Cloudy with a chance of love & food");
  await choose("love");
  // The last one can't be taken away.
  await choose("food");
  await expect(forecast).toHaveText("Cloudy with a chance of food");

  await choose("everything");
  await expect(forecast).toContainText("rainbow storm");

  await page.getByRole("textbox").fill("tacos 🌮");
  await expect(forecast).toHaveText("Cloudy with a chance of tacos 🌮");
  // Clicking what was selected before brings it back.
  await choose("everything");
  await expect(forecast).toContainText("rainbow storm");
  await choose("everything");
  await expect(forecast).toHaveText("Cloudy with a chance of money");
  await expect(page.getByRole("textbox")).toHaveValue("");

  await page.getByRole("slider", { name: "Rain" }).fill("0");
  await expect(page.getByText("Dry")).toBeVisible();
});
