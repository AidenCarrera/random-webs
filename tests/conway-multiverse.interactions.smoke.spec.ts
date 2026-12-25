import { expect, test, type Page } from "@playwright/test";

import {
  COLUMNS,
  ROWS,
  ruleAt,
  TILE,
} from "../src/app/conway-multiverse/lib/atlas";
import { fitMap, MAX_ZOOM } from "../src/app/conway-multiverse/lib/camera";
import {
  FIRST_SEED,
  SEED_SIZE,
} from "../src/app/conway-multiverse/lib/patterns";
import { parseRule, ruleString } from "../src/app/conway-multiverse/lib/rules";
import { World } from "../src/app/conway-multiverse/lib/world";

// Without a GPU every pixel counts.
test.use({ viewport: { width: 960, height: 640 } });

const getMap = (page: Page) =>
  page.getByRole("img", { name: /^Map of 2,116 universes/ });
const getGeneration = (page: Page) =>
  page.getByLabel("Generation", { exact: true });
const getRule = (page: Page) => page.getByLabel("Rule", { exact: true });

test("travels between universes and back to the map", async ({ page }) => {
  await page.goto("/conway-multiverse");
  await expect(getGeneration(page)).not.toHaveText("0");

  await page.getByRole("button", { name: /Ant Colony/ }).click();
  await expect(getRule(page)).toHaveText("B3/S234");
  await expect(page).toHaveURL(/#B3\/S234$/);

  await page
    .getByRole("button", { name: "Travel to B3/S23", exact: true })
    .click();
  await expect(getRule(page)).toHaveText("B3/S23");
  await expect(
    page.getByRole("heading", { name: "Conway's Life" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Birth with 6 neighbors" }).click();
  await expect(getRule(page)).toHaveText("B36/S23");
  await expect(
    page.getByRole("heading", { name: "Off the map" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Back to the map" }).click();
  await expect(getMap(page)).toBeVisible();
  await expect(page).not.toHaveURL(/#/);
});

// The map runs on the GPU, and an open universe on the CPU.
test("the map agrees with the universes on it", async ({ page }) => {
  await page.goto("/conway-multiverse");
  await expect(getGeneration(page)).not.toHaveText("0");
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Start over" }).click();
  await expect(getGeneration(page)).toHaveText("0");
  for (let i = 1; i <= 9; i++) {
    await page.keyboard.press("n");
    await expect(getGeneration(page)).toHaveText(String(i));
  }

  // The last two would flash, so they're shown inverted right now.
  for (const text of ["B3/S23", "B345/S4567", "B0/S01", "B0123/S01"]) {
    const world = new World(TILE, TILE, parseRule(text)!);
    world.load(FIRST_SEED, SEED_SIZE);
    for (let i = 0; i < 9; i++) world.step();

    await page.evaluate((hash) => (window.location.hash = hash), text);
    await expect(getRule(page)).toHaveText(text);
    await expect(page.getByLabel("Population")).toHaveText(
      String(world.population),
    );
    await page.getByRole("button", { name: "Back to the map" }).click();
    await expect(page.getByLabel("Population")).toBeHidden();
  }
});

test("zooms into a corner of the map and pans with a trackpad", async ({
  page,
}) => {
  await page.goto("/conway-multiverse");
  await expect(getGeneration(page)).not.toHaveText("0");
  await page.getByRole("button", { name: "Pause" }).click();

  const map = getMap(page);
  const box = (await map.boundingBox())!;
  const view = fitMap(box);
  // The middle of the universe in the top left.
  const x = box.x + box.width / 2 + (TILE / 2 - view.x) * view.zoom;
  const y = box.y + box.height / 2 + (TILE / 2 - view.y) * view.zoom;

  // Mouse wheel notches zoom around the cursor, even well past the limit.
  await page.mouse.move(x, y);
  for (let i = 0; i < 40; i++) await page.mouse.wheel(0, -100);
  await page.waitForTimeout(1000);

  // Trackpad scrolls slide the map instead: one universe down, then one along.
  const at = { clientX: x, clientY: y };
  for (const [name, axis] of [
    ["deltaY", ROWS],
    ["deltaX", COLUMNS],
  ] as const) {
    for (let i = 0; i < MAX_ZOOM; i++) {
      await map.dispatchEvent("wheel", { ...at, [name]: axis.starts[1] });
    }
  }
  // A trackpad pinch zooms around the cursor too.
  for (let i = 0; i < 10; i++) {
    await map.dispatchEvent("wheel", { ...at, deltaY: 6, ctrlKey: true });
  }

  await page.mouse.click(x, y);
  await expect(getRule(page)).toHaveText(
    ruleString(ruleAt({ column: 1, row: 1 })),
  );
});

test("opens a linked universe and draws in it", async ({ page }) => {
  await page.goto("/conway-multiverse#B3/S12345");
  await expect(getRule(page)).toHaveText("B3/S12345");
  await expect(page.getByRole("heading", { name: "Maze" })).toBeVisible();
  const population = page.getByLabel("Population");
  await expect(population).toBeVisible();

  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(population).toHaveText("0");
  await expect(page.getByText("Draw some cells")).toBeVisible();

  const board = page.getByRole("img", { name: /^Universe B3\/S12345/ });
  await board.click({ position: { x: 200, y: 200 } });
  await expect(population).toHaveText("1");
  await page.getByRole("button", { name: "Glider", exact: true }).click();
  await board.click({ position: { x: 400, y: 300 } });
  await expect(population).toHaveText("6");

  // A lone cell has no neighbors to survive with, even in Maze.
  await page.getByRole("button", { name: "Clear" }).click();
  await page.getByRole("button", { name: "Pencil" }).click();
  await board.click({ position: { x: 200, y: 200 } });
  await page.getByRole("button", { name: "Step" }).click();
  await expect(population).toHaveText("0");
});
