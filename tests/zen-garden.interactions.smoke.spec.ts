import { readFile } from "node:fs/promises";

import { expect, test, type Page } from "@playwright/test";

// The garden is drawn in software here, so fewer pixels keep it quick.
test.use({ viewport: { width: 720, height: 520 } });

const STARTER = "Your garden, with 5 things in it";
const PLANTED = "Your garden, with 6 things in it";

const press = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).click();

const getGarden = (page: Page, name: string) =>
  page.getByRole("img", { name, exact: true });

test.describe("zen garden interactions", () => {
  // Starting up without a graphics card takes a while when tests share the CPU.
  test.describe.configure({ timeout: 60_000 });

  test.beforeEach(async ({ page }) => {
    await page.goto("/zen-garden", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("region", { name: "Tools" })).toBeVisible({
      timeout: 20_000,
    });
    await expect(getGarden(page, STARTER)).toBeVisible();
  });

  test("plants, undoes, redoes, and remembers", async ({ page }) => {
    await press(page, "Moss");
    await page.mouse.click(600, 200);
    await expect(getGarden(page, PLANTED)).toBeVisible();

    await press(page, "Undo");
    await expect(getGarden(page, STARTER)).toBeVisible();
    await page.keyboard.press("Control+y");
    await expect(getGarden(page, PLANTED)).toBeVisible();

    await page.reload();
    await expect(getGarden(page, PLANTED)).toBeVisible({ timeout: 20_000 });
  });

  test("rakes, pours, and digs", async ({ page }) => {
    const drag = async () => {
      await page.mouse.move(560, 150);
      await page.mouse.down();
      await page.mouse.move(660, 220, { steps: 4 });
      await page.mouse.up();
    };
    const undo = page.getByRole("button", { name: "Undo" });

    for (const tool of ["Rake", "Water"]) {
      await press(page, tool);
      await drag();
      await expect(undo).toBeEnabled();
      await undo.click();
      await expect(undo).toBeDisabled();
    }

    await press(page, "Shovel");
    await press(page, "Dig up everything");
    await expect(
      getGarden(page, "Your garden, with 0 things in it"),
    ).toBeVisible();
  });

  test("picks tools with their keys, and turns things", async ({ page }) => {
    // A slider that still has the focus shouldn't swallow the keys.
    await page.getByLabel("Size").focus();
    for (const [key, name] of [
      ["2", "Rake"],
      ["3", "Water"],
      ["5", "Shovel"],
      ["1", "Plant"],
      ["4", "Turn"],
    ]) {
      await page.keyboard.press(key);
      await expect(
        page.getByRole("button", { name, exact: true }),
      ).toHaveAttribute("aria-pressed", "true");
    }

    const getTurns = () =>
      page.evaluate((): number[] =>
        JSON.parse(
          localStorage.getItem("zen-garden") ?? '{"garden":{"items":[]}}',
        ).garden.items.map(({ turn }: { turn: number }) => turn),
      );
    // The boulder is here once the camera has settled.
    await expect(async () => {
      await page.mouse.move(300, 225);
      await page.mouse.down();
      await page.mouse.move(400, 225, { steps: 4 });
      await page.mouse.up();
      expect((await getTurns())[0]).toBeGreaterThan(1.6);
    }).toPass();
    await expect(getGarden(page, STARTER)).toBeVisible();
  });

  test("changes the scenery, and keeps gardens as files", async ({ page }) => {
    await press(page, "Settings");
    await press(page, "Black sand");
    await press(page, "Rain");
    await page.getByLabel("Time of day").fill("1");

    const download = page.waitForEvent("download");
    await press(page, "Save to a file");
    const path = await (await download).path();
    expect(JSON.parse(await readFile(path, "utf8")).look).toEqual({
      sand: "black",
      weather: "Rain",
      hour: 1,
    });

    const file = page.getByLabel("Open a file");
    await file.setInputFiles({
      name: "shopping.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"milk": 2}'),
    });
    await expect(
      page.getByText("That file isn't a saved garden."),
    ).toBeVisible();

    await press(page, "Clear");
    await file.setInputFiles(path);
    await expect(
      page.getByRole("button", { name: "Rain", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("switches to a preset, and resets the plot", async ({ page }) => {
    await press(page, "Settings");
    await press(page, "First snow");
    await expect(
      getGarden(page, "Your garden, with 8 things in it"),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Snow", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");

    await press(page, "Reset plot");
    await expect(getGarden(page, STARTER)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Clear", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("puts the tools away while sitting back", async ({ page }) => {
    await press(page, "Sit back");
    await expect(page.getByRole("region", { name: "Tools" })).toBeHidden();
    await press(page, "Back to gardening");
    await expect(page.getByRole("region", { name: "Tools" })).toBeVisible();
  });

  test("fits every tool on a phone held sideways", async ({ page }) => {
    await page.setViewportSize({ width: 667, height: 375 });
    for (const name of ["Undo", "Plant", "Shovel", "Redo", "Save picture"]) {
      await expect(
        page.getByRole("button", { name, exact: true }),
      ).toBeInViewport({ ratio: 1 });
    }
    await expect(page.getByLabel("Size")).toBeInViewport({ ratio: 1 });
  });
});
