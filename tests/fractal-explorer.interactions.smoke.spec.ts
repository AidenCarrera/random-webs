import { expect, test } from "@playwright/test";

// Without a GPU every pixel counts.
test.use({ viewport: { width: 400, height: 600 } });

test("opens a link, visits a place, zooms, and shares the picture", async ({
  page,
}) => {
  await page.goto("/fractal-explorer#-0.1597,1.0338,110");
  await expect(page.getByText("110×")).toBeVisible();

  await page.getByRole("button", { name: "Places" }).click();
  await page.getByRole("button", { name: "Rabbit Julia" }).click();
  await expect(page.getByRole("button", { name: "Mandelbrot" })).toBeVisible();

  const depth = page.getByRole("slider", { name: "Depth" });
  const before = Number(await depth.inputValue());
  await page.mouse.move(300, 200);
  await page.mouse.wheel(0, -600);
  await expect
    .poll(async () => Number(await depth.inputValue()))
    .toBeGreaterThan(before);

  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Download PNG" }).click();
  await expect(
    page.getByRole("dialog").getByRole("link", { name: "Download PNG" }),
  ).toHaveAttribute("download", /\.png$/);
});
