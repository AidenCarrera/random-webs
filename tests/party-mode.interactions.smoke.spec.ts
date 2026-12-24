import { expect, test } from "@playwright/test";

test("each click turns the party up, and it winds down alone", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/party-mode");

  const main = page.locator("main");
  const celebrate = page.getByRole("button", { name: "CELEBRATE" });
  for (const level of ["1", "2", "3", "3"]) {
    await celebrate.click();
    await expect(main).toHaveAttribute("data-level", level);
  }

  await page.getByRole("button", { name: "Keep the party going" }).click();
  await page.clock.fastForward(5000);
  await expect(main).toHaveAttribute("data-level", "3");

  await page.getByRole("button", { name: "Keep the party going" }).click();
  for (const level of ["2", "1", "0"]) {
    await page.clock.fastForward(5000);
    await expect(main).toHaveAttribute("data-level", level);
  }
  await expect(page.getByText("Click for a party!")).toBeVisible();
});
