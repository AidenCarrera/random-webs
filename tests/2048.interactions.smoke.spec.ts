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

/** From the starting cell in row 2, column 2. */
async function dropInLastCorner(page: Page) {
  for (const key of ["ArrowDown", "ArrowDown", "ArrowDown"]) {
    await page.keyboard.press(key);
  }
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
}

test("drops the tile you pick, and the computer answers", async ({ page }) => {
  const board = await openGame(page, [[64, 32, 16, 2]]);
  await page.getByRole("button", { name: "8", exact: true }).click();
  const box = (await board.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.6);
  await expect(
    board.getByRole("cell", { name: "8", exact: true }),
  ).toBeVisible();
  await expect(getCount(page, "Tiles")).toContainText("21");
  await expect(page.getByRole("status")).toContainText("The computer slides");
});

test("switches tiles with a right-click or a key", async ({ page }) => {
  const board = await openGame(page, [[64, 32, 16, 2]]);
  const pick = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await board.click({ button: "right" });
  await expect(pick("4")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("8");
  await expect(pick("8")).toHaveAttribute("aria-pressed", "true");
  await expect(getCount(page, "Tiles")).toContainText("20");
});

test("gets the computer stuck and keeps the record", async ({ page }) => {
  await openGame(page, [
    [2, 4, 8, 16],
    [32, 64, 128, 256],
    [2, 4, 8, 16],
    [32, 64, 128, 0],
  ]);
  await dropInLastCorner(page);
  await expect(page.getByText("Stuck at 256!")).toBeVisible();
  await expect(getCount(page, "Record")).toContainText("256 in 21");

  await page.getByRole("button", { name: "Play again" }).click();
  await expect(getCount(page, "Tiles")).toContainText("0");
  await expect(getCount(page, "Record")).toContainText("256 in 21");
});

test("lets the computer win at 2048", async ({ page }) => {
  await openGame(page, [
    [1024, 1024, 8, 16],
    [32, 64, 128, 256],
    [2, 4, 8, 16],
    [32, 64, 128, 0],
  ]);
  await dropInLastCorner(page);
  await expect(page.getByText("It made it to 2048.")).toBeVisible();
  await expect(getCount(page, "Record")).toContainText("–");
});
