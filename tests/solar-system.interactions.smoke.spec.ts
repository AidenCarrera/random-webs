import { expect, test, type Page } from "@playwright/test";

const getPlanets = (page: Page) =>
  page
    .getByRole("navigation", { name: "Star and planets" })
    .getByRole("button");

const openSystem = async (page: Page, name: string) => {
  await page.getByRole("heading", { level: 1 }).getByRole("button").click();
  await page.getByRole("button", { name }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
};

test.describe("solar system interactions", () => {
  // Without a graphics card, the whole scene gets drawn by the processor.
  test.slow();

  test.beforeEach(async ({ page }) => {
    await page.goto("/solar-system");
    // The date shows up once the scene is running.
    await expect(page.getByText(/^\w{3} \d+, \d{4}$/)).toBeVisible();
  });

  test("loads a preset and customizes a new planet", async ({ page }) => {
    await expect(getPlanets(page)).toHaveCount(9);
    await openSystem(page, "Blank");
    await expect(page.getByText("Nothing here yet")).toBeVisible();

    await page.getByRole("button", { name: "New planet" }).click();
    await page.getByLabel("Name", { exact: true }).fill("Kepler Test");
    await expect(
      page.getByRole("heading", { name: "Kepler Test" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Mars", exact: true }).click();
    const rings = page.getByRole("switch", { name: "Rings" });
    const hadRings = await rings.isChecked();
    await rings.click();
    await expect(rings).toBeChecked({ checked: !hadRings });

    await page.getByRole("tab", { name: "Orbit" }).click();
    await page
      .getByRole("slider", { name: "Distance to the star" })
      .press("End");
    await expect(page.getByText("465 years")).toBeVisible();
  });

  test("deletes a planet, brings it back, and shares it", async ({ page }) => {
    await getPlanets(page).filter({ hasText: "Mars" }).click();
    await page.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("7 planets")).toBeVisible();
    // The address holds the system, so a link opens the same one.
    await expect(page).toHaveURL(/#[\w-]+$/);
    const link = page.url();

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByText("8 planets")).toBeVisible();
    await expect(page).not.toHaveURL(/#/);

    await page.goto(link);
    await expect(page.getByText("7 planets")).toBeVisible();
  });

  test("controls time", async ({ page }) => {
    const speed = page.getByRole("slider", { name: "Speed of time" });
    await expect(page.getByText("30 days a second")).toBeVisible();
    await speed.fill("-50");
    await expect(page.getByText("30 days a second, backward")).toBeVisible();

    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Pause" }).click();
    await expect(page.getByText("Paused")).toBeVisible();
    await page.getByRole("button", { name: "Play" }).click();
    await expect(page.getByText("30 days a second, backward")).toBeVisible();
  });

  test("swaps the star and changes the view", async ({ page }) => {
    await getPlanets(page).first().click();
    await page.getByRole("button", { name: "Customize" }).click();
    await page.getByRole("button", { name: "Red dwarf" }).click();
    await page.getByRole("button", { name: "Done" }).click();
    await expect(
      page.getByRole("heading", { name: "Red dwarf" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "View" }).click();
    const names = page.getByRole("switch", { name: "Names" });
    await names.click();
    await expect(names).not.toBeChecked();
  });

  test("saves a picture", async ({ page }) => {
    await page.getByRole("button", { name: "Save picture" }).click();
    const image = page.getByRole("dialog").getByRole("img", { name: /space/ });
    await expect(image).toHaveJSProperty("naturalWidth", 2560);
  });
});
