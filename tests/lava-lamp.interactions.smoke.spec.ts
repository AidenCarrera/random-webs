import { expect, test } from "@playwright/test";

test("remembers the lamp, and switches off by its base", async ({ page }) => {
  await page.goto("/lava-lamp");
  await page.getByRole("button", { name: "Globe" }).click();
  await page.getByRole("button", { name: "Reactor" }).click();
  await page.getByRole("slider", { name: "Heat" }).fill("80");
  await page.reload();

  for (const name of ["Globe", "Reactor"]) {
    await expect(page.getByRole("button", { name })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
  await expect(page.getByRole("slider", { name: "Heat" })).toHaveValue("80");

  const lamp = page.getByRole("img", { name: /lava lamp/ });
  const { width, height } = page.viewportSize()!;
  await expect(async () => {
    await lamp.click({ position: { x: width / 2, y: height * 0.65 } });
    await expect(lamp).toHaveAccessibleName(/switched off/, { timeout: 200 });
  }).toPass();

  await page.keyboard.press("Space");
  await expect(lamp).toHaveAccessibleName(/glowing/);
});

test("randomizes the lamp", async ({ page }) => {
  await page.goto("/lava-lamp");
  const wax = page.getByLabel("Wax color");
  const before = await wax.inputValue();
  await page.getByRole("button", { name: "Randomize" }).click();
  await expect(wax).not.toHaveValue(before);
});
