import { expect, test } from "@playwright/test";

test.describe("maze generator interactions", () => {
  test("starts square, and solves it with each solver", async ({ page }) => {
    await page.goto("/maze-generator", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: "Labyrinth" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Square", pressed: true }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "New maze" })).toBeVisible({
      timeout: 15_000,
    });

    for (const name of ["Depth-first", "Breadth-first", "A*"]) {
      const solver = page.getByRole("button", { name });
      await solver.click();
      await expect(solver).toContainText(/\d+ steps, \d+% searched/, {
        timeout: 15_000,
      });
      await expect(page.getByText(/The way out takes \d+ steps/)).toBeVisible();
    }
  });

  test("walks with the arrow keys, and starts over", async ({ page }) => {
    await page.goto("/maze-generator", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Skip ahead" }).click();
    await expect(page.getByText(/Use the arrow keys/)).toBeVisible();

    // The start always has a door to one of these.
    await page.keyboard.press("ArrowRight", { delay: 300 });
    await page.keyboard.press("ArrowDown", { delay: 300 });
    await page.getByRole("button", { name: "Start over" }).click();
    await expect(page.getByText(/Use the arrow keys/)).toBeVisible();
  });

  test("explains how to edit walls, and solves the maze again", async ({
    page,
  }) => {
    await page.goto("/maze-generator", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Skip ahead" }).click();
    await page.getByRole("button", { name: "Edit walls" }).click();
    await expect(page.getByText(/Pick a dashed line/)).toBeVisible();

    const solver = page.getByRole("button", { name: "Breadth-first" });
    await solver.click();
    await expect(solver).toContainText(/\d+ steps/, { timeout: 15_000 });

    // The wall to the right of the start.
    const board = page.getByRole("img", { name: /The maze/ });
    const { width } = (await board.boundingBox())!;
    const room = width / 16.24;
    const at = (x: number, y: number) => ({
      x: (x + 0.12) * room,
      y: (y + 0.12) * room,
    });
    const before = await board.screenshot();
    await board.click({ position: at(1, 0.5) });
    await expect(solver).toContainText(/\d+ steps|No way out/);
    expect(before.equals(await board.screenshot())).toBe(false);

    await page.getByRole("button", { name: "Done" }).click();
    await expect(page.getByText(/Pick a dashed line/)).toBeHidden();
  });

  test("keeps custom colors after a reload", async ({ page }) => {
    await page.goto("/maze-generator", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Sunset" }).click();
    await expect(
      page.getByRole("button", { name: "Sunset", pressed: true }),
    ).toBeVisible();

    const walls = page.getByLabel("Wall color");
    await walls.fill("#ffd700");
    await expect(
      page.getByRole("button", { name: "Sunset", pressed: false }),
    ).toBeVisible();
    // Light walls turn the page dark.
    await expect(page.locator("main")).toHaveAttribute("data-dark");

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(walls).toHaveValue("#ffd700");
  });

  test("prints in black and white, or in the chosen colors", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.print = () => {};
    });
    await page.goto("/maze-generator", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Skip ahead" }).click();
    // Printing has to wait for the maze.
    await expect(
      page.getByRole("button", { name: "Black & white" }),
    ).toBeEnabled();
    await page.emulateMedia({ media: "print" });
    const print = (name: string) =>
      page
        .getByRole("button", { name, exact: true, includeHidden: true })
        .dispatchEvent("click");
    const paths = page.locator("svg path");

    await print("Black & white");
    await expect(paths.filter({ visible: true })).toHaveCount(2);
    // The walls and the exit, and one path for each room.
    await print("Color");
    await expect(paths.filter({ visible: true })).toHaveCount(2 + 16 * 16);

    // A second print shows what has changed since.
    const rooms = page.locator("svg path[style]").filter({ visible: true });
    const getFloors = () =>
      rooms.evaluateAll((all) => all.map((room) => room.getAttribute("style")));
    const unsolved = await getFloors();
    await page
      .getByRole("button", { name: "A*", includeHidden: true })
      .dispatchEvent("click");
    await expect(page.getByText(/The way out takes/)).toBeAttached({
      timeout: 15_000,
    });
    await print("Color");
    expect(await getFloors()).not.toEqual(unsolved);
  });

  test("clears a solution, even after resting", async ({ page }) => {
    await page.goto("/maze-generator", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Skip ahead" }).click();
    const clear = page.getByRole("button", { name: "Clear path" });
    await expect(clear).toBeDisabled();
    const board = page.getByRole("img", { name: /The maze/ });
    // A new maze fades in for a second.
    await page.waitForTimeout(1500);
    const clean = await board.screenshot();

    await page.getByRole("button", { name: "A*" }).click();
    await expect(page.getByText(/The way out takes/)).toBeVisible({
      timeout: 15_000,
    });
    // The board stops drawing after two seconds.
    await page.waitForTimeout(3500);
    expect(clean.equals(await board.screenshot())).toBe(false);
    await clear.click();
    await expect(clear).toBeDisabled();
    await expect
      .poll(async () => clean.equals(await board.screenshot()))
      .toBe(true);
  });
});
