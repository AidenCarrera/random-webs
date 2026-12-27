import { expect, test, type Page } from "@playwright/test";

import { TILE } from "../src/app/conway-multiverse/lib/atlas";
import {
  FIRST_SEED,
  SEED_SIZE,
} from "../src/app/conway-multiverse/lib/patterns";
import { parseRule } from "../src/app/conway-multiverse/lib/rules";
import { World } from "../src/app/conway-multiverse/lib/world";

// Without a GPU every pixel counts.
test.use({ viewport: { width: 960, height: 640 } });

const getGeneration = (page: Page) =>
  page.getByLabel("Generation", { exact: true });
const getRule = (page: Page) => page.getByLabel("Rule", { exact: true });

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

  // The last one would flash, so it's shown inverted right now.
  for (const text of ["B3/S23", "B0/S01"]) {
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
