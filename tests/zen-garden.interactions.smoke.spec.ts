import { expect, test, type Page } from "@playwright/test";

// The garden is drawn in software here, so fewer pixels keep it quick.
test.use({ viewport: { width: 720, height: 520 } });

const press = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).click();

const expectItems = (page: Page, count: number) =>
  expect(
    page.getByRole("img", { name: `Your garden, with ${count} things in it` }),
  ).toBeVisible();

test("plants, undoes, and keeps a garden, also as a file", async ({ page }) => {
  await page.goto("/zen-garden");
  await expectItems(page, 5);
  await press(page, "Moss");
  await page.mouse.click(600, 200);
  await expectItems(page, 6);
  await press(page, "Undo");
  await expectItems(page, 5);
  await press(page, "Redo");
  await expectItems(page, 6);

  await page.reload();
  await expectItems(page, 6);

  await press(page, "Settings");
  const download = page.waitForEvent("download");
  await press(page, "Save to a file");
  const file = await (await download).path();
  await press(page, "Reset plot");
  await expectItems(page, 5);
  await page.getByLabel("Open a file").setInputFiles(file);
  await expectItems(page, 6);
});
