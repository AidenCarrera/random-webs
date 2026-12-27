import { expect, test, type Page } from "@playwright/test";

async function openGame(page: Page, rows: number[][]) {
  await page.goto("/2048");
  await page.evaluate(
    (tiles) =>
      localStorage.setItem("2048:game", JSON.stringify({ tiles, placed: 20 })),
    rows.flatMap((values, row) =>
      values
        .map((value, col) => ({ id: row * 4 + col + 1, value, row, col }))
        .filter(({ value }) => value > 0),
    ),
  );
  await page.reload();
  const board = page.getByRole("group", { name: "2048 board" });
  // Tiles only show up once the page can take key presses.
  await expect(board.getByRole("cell", { name: /\d/ }).first()).toBeVisible();
  return board;
}

const getCount = (page: Page, name: string) =>
  page.getByText(name, { exact: true }).locator("..");

test("gets the computer stuck and keeps the record", async ({ page }) => {
  const board = await openGame(page, [
    [2, 4, 8, 16],
    [32, 64, 128, 256],
    [2, 4, 8, 16],
    [32, 64, 128, 0],
  ]);
  const { width, height } = (await board.boundingBox())!;
  await board.click({ position: { x: width * 0.85, y: height * 0.85 } });
  await expect(page.getByText("Stuck at 256!")).toBeVisible();
  await expect(getCount(page, "Record")).toContainText("256 in 21");

  await page.getByRole("button", { name: "Play again" }).click();
  await expect(getCount(page, "Tiles")).toContainText("0");
  await expect(getCount(page, "Record")).toContainText("256 in 21");
});
