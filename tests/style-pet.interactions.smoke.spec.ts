import { expect, test, type Page } from "@playwright/test";

// The console is drawn without a GPU here, so a small one is much faster.
test.use({ viewport: { width: 360, height: 560 } });

const getStatus = (page: Page) => page.getByRole("status");

/** Skips the start, which also shows that the page has hydrated. */
async function openMenu(page: Page) {
  await page.goto("/style-pet");
  await expect(getStatus(page)).toHaveText("STYLE PET");
}

async function press(page: Page, ...keys: string[]) {
  for (const key of keys) await page.keyboard.press(key);
}

test("feeds, dresses, names, and remembers the pet", async ({ page }) => {
  await openMenu(page);
  await press(page, "x");
  await expect(getStatus(page)).toHaveText("CYBER-KITY: feed 70");
  await press(page, "x");
  await expect(getStatus(page)).toHaveText("+18 XP");

  await press(page, "ArrowLeft", "x", "ArrowDown", "ArrowDown", "ArrowRight");
  await expect(getStatus(page)).toHaveText("HAT, COWBOY");
  await press(page, "ArrowUp", "ArrowUp", "x");
  for (let index = 0; index < 10; index++) await press(page, "Backspace");
  await page.keyboard.type("mochi");
  await expect(getStatus(page)).toHaveText("Name: MOCHI");
  await press(page, "Enter");
  await expect(getStatus(page)).toHaveText("NAME, MOCHI");

  await page.reload();
  await expect(getStatus(page)).toHaveText("STYLE PET");
  await press(page, "x");
  await expect(getStatus(page)).toHaveText(/^MOCHI: feed 9\d$/);
});

test("the parts of the console work with a pointer", async ({ page }) => {
  await openMenu(page);
  const { width, height } = page.viewportSize()!;
  const middle = { x: width / 2, y: height / 2 };

  // The second game on the screen itself.
  await page.mouse.click(middle.x + width * 0.15, height * 0.2);
  await expect(getStatus(page)).toHaveText("TOWER, score 0");

  // Over to the back, where the cartridge is.
  await page.mouse.move(20, middle.y);
  await page.mouse.down();
  await page.mouse.move(20 + 290, middle.y, { steps: 6 });
  await page.mouse.up();
  await expect
    .poll(async () => {
      await page.mouse.click(middle.x, height * 0.3);
      return getStatus(page).textContent();
    })
    .toBe("Off, no cartridge");
  await expect(getStatus(page)).toHaveText("DIGGER, score 0");
});

test("the keys leave links and tabbing alone", async ({ page }) => {
  await openMenu(page);
  await page.getByRole("button", { name: "Right" }).focus();
  await press(page, "Enter");
  await expect(getStatus(page)).toHaveText("TOWER");
  await press(page, "Tab");
  await expect(page.getByRole("button", { name: "Down" })).toBeFocused();
  await expect(getStatus(page)).toHaveText("TOWER");

  await page.locator("[data-home-badge]").focus();
  await press(page, "Enter");
  await expect(page).toHaveURL(/\/$/);
});
