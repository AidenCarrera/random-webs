import { expect, test } from "@playwright/test";

test("a race counts mistakes and keeps the record", async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.goto("/typing-racer");
  // Drawing the city without a GPU takes longer than the countdown.
  await page.clock.pauseAt(60_000);
  await expect(page.getByRole("button", { name: /^RIVAL/ })).toBeDisabled();
  await page.getByRole("button", { name: "Launch race" }).dblclick();

  const field = page.getByRole("textbox");
  const text = (await field.getAttribute("aria-label"))!.replace("Type: ", "");
  await expect(field).toBeFocused();
  await field.press("T");
  await expect(field).toHaveValue("");
  for (const count of ["3", "2", "1"]) {
    await expect(page.getByText(count, { exact: true })).toBeVisible();
    await page.clock.fastForward(1000);
  }

  await field.press("#");
  await field.pressSequentially(text.slice(0, 2));
  await field.press("Home");
  await field.pressSequentially(text.slice(2, -1));
  await page.clock.fastForward(20_000);
  await field.press(text.at(-1)!);

  const results = page.getByRole("region", { name: "Results" });
  await expect(results).toContainText("New record!");
  await expect(results).toContainText("99% accurate, with 1 mistake");

  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("button", { name: /^RIVAL/ })).toBeEnabled();
  await page.reload();
  await expect(page.getByText(/^Your record: \d+ WPM/)).toBeVisible();
});
