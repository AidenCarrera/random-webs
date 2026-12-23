import { expect, test, type Page } from "@playwright/test";

import { WEBSITES } from "../src/lib/websites.ts";

const storageKey = "random-webs-revealed-websites";
const website = WEBSITES.find((entry) => entry.path === "/magic-8-ball")!;

const readSavedPaths = (page: Page) =>
  page.evaluate(
    (key) => JSON.parse(window.localStorage.getItem(key) ?? "[]") as string[],
    storageKey,
  );

test("visiting a website directly unlocks it and links back home", async ({
  page,
}) => {
  await page.goto(website.path, { waitUntil: "domcontentloaded" });

  await expect.poll(() => readSavedPaths(page)).toContain(website.path);

  const structuredData = await page
    .locator('script[type="application/ld+json"]')
    .evaluateAll((scripts) =>
      scripts.flatMap(
        (script) =>
          (JSON.parse(script.textContent ?? "{}") as { "@graph"?: unknown[] })[
            "@graph"
          ] ?? [],
      ),
    );
  expect(structuredData).toContainEqual(
    expect.objectContaining({
      "@type": "WebApplication",
      name: website.title,
    }),
  );

  const homeLink = page.locator("[data-home-badge]");
  await expect(homeLink).toHaveAttribute("href", "/");
  await homeLink.click();
  await expect(page).toHaveURL(/\/$/);

  const grid = page.locator("[data-website-grid]");
  await expect(grid.getByRole("link", { name: website.title })).toBeVisible();
  await expect(grid.getByRole("link")).toHaveCount(1);
});

test("exploring from a stale tab keeps discoveries from other tabs", async ({
  context,
  page,
}) => {
  await page.goto("/");

  const otherTab = await context.newPage();
  await otherTab.goto(website.path);
  await expect.poll(() => readSavedPaths(otherTab)).toContain(website.path);

  await page.getByRole("button", { name: "Explore Random Website" }).click();
  await expect(page).not.toHaveURL(/\/$/);

  const savedPaths = await readSavedPaths(page);
  expect(savedPaths).toContain(website.path);
  expect(savedPaths).toContain(new URL(page.url()).pathname);
});
