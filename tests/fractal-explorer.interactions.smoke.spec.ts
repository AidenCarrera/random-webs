import { expect, test, type Page } from "@playwright/test";

// Without a GPU every pixel counts.
test.use({ viewport: { width: 720, height: 600 } });

const getDepth = async (page: Page) =>
  Number(await page.getByRole("slider", { name: "Depth" }).inputValue());

test("zooms toward the pointer and dives by itself", async ({ page }) => {
  await page.goto("/fractal-explorer");
  expect(await getDepth(page)).toBe(0);
  await page.mouse.move(300, 200);
  await page.mouse.wheel(0, -600);
  await expect.poll(() => getDepth(page)).toBeGreaterThan(0.4);
  // The address follows along, so the spot can be shared.
  await expect(page).toHaveURL(/#-?[\d.]+,-?[\d.]+,3\.\d+$/);

  const before = await getDepth(page);
  await page.getByRole("button", { name: "Dive" }).click();
  await expect.poll(() => getDepth(page)).toBeGreaterThan(before + 0.2);
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Dive" })).toBeVisible();
});

test("swaps the Mandelbrot set for a Julia set and back", async ({ page }) => {
  await page.goto("/fractal-explorer");
  await page.getByRole("button", { name: "Julia set" }).click();
  await expect(page).toHaveURL(/#0\.0000,0\.0000,0\.800,-0\.8/);

  const map = page.getByRole("img", { name: "Drag across it" });
  await map.click({ position: { x: 60, y: 60 } });
  await expect(page).not.toHaveURL(/,-0\.8/);

  await page.getByRole("button", { name: "Mandelbrot" }).click();
  await expect(page.getByRole("button", { name: "Julia set" })).toBeVisible();
});

test("opens links, visits places, and shares the picture", async ({ page }) => {
  await page.goto("/fractal-explorer#-0.1597,1.0338,110");
  await expect(page.getByText("110×")).toBeVisible();

  await page.getByRole("button", { name: "Places" }).click();
  await page.getByRole("button", { name: "Rabbit Julia" }).click();
  await expect(page.getByRole("button", { name: "Mandelbrot" })).toBeVisible();

  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Ocean" }).click();
  await page.getByRole("slider", { name: "Relief" }).fill("20");
  await page.getByRole("button", { name: "Download PNG" }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("link", { name: "Download PNG" }),
  ).toHaveAttribute("download", "fractal-ocean.png");
});
