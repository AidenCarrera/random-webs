import { expect, test, type Page } from "@playwright/test";

import { RACE_MS } from "../src/app/algo-race/lib/race";

/** How tall the bars are in every column of every canvas. */
const readBars = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("canvas")].map((canvas) => {
      const { width, height } = canvas;
      const context = canvas.getContext("2d")!;
      const { data } = context.getImageData(0, 0, width, height);
      return Array.from({ length: width }, (_, x) => {
        let y = 0;
        while (y < height && data[(y * width + x) * 4 + 3] === 0) y++;
        return height - y;
      }).filter((barHeight) => barHeight > 0);
    }),
  );

const countDrops = (heights: number[]) =>
  heights.filter((height, x) => x > 0 && height < heights[x - 1] - 2).length;

test.beforeEach(async ({ page }) => {
  await page.goto("/algo-race");
});

test("races the biggest size in slow motion", async ({ page }) => {
  test.setTimeout(RACE_MS * 3);
  await page.getByRole("button", { name: "1000 bars" }).click();
  for (const heights of await readBars(page)) {
    expect(countDrops(heights)).toBeGreaterThan(10);
  }

  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByText(/Slowed down/)).toBeVisible();
  const start = Date.now();
  await expect(page.getByRole("button", { name: "New race" })).toBeVisible({
    timeout: RACE_MS * 1.5,
  });
  const elapsed = Date.now() - start;
  expect(elapsed).toBeGreaterThan(RACE_MS * 0.85);
  expect(elapsed).toBeLessThan(RACE_MS * 1.25);

  for (const place of ["1st", "2nd", "3rd", "4th", "5th", "6th"]) {
    await expect(page.getByText(place, { exact: true })).toBeVisible();
  }
  for (const heights of await readBars(page)) {
    expect(heights.length).toBeGreaterThan(10);
    expect(countDrops(heights)).toBe(0);
  }
});

test("pauses, skips to the end, and judges the pick", async ({ page }) => {
  await page.getByRole("button", { name: "Pick Merge Sort to win" }).click();
  await page.getByRole("button", { name: "Reversed" }).click();
  await expect(page.getByText("You picked Merge Sort.")).toBeVisible();

  await page.keyboard.press("Space");
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
  const frozen = await readBars(page);
  await page.waitForTimeout(300);
  expect(await readBars(page)).toEqual(frozen);

  await page.getByRole("button", { name: "Skip to the end" }).click();
  await expect(
    page.getByText(/wins, .+ (You called it|Your pick came)/),
  ).toBeVisible();

  await page.getByRole("button", { name: "New race" }).click();
  await expect(page.getByRole("button", { name: "Start" })).toBeEnabled();
  await expect(page.getByText("1st", { exact: true })).toHaveCount(0);
});
