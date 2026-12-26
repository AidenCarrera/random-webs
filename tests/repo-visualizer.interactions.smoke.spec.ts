import { expect, test, type Page } from "@playwright/test";

const COMMITS = 40;
const LOG = Array.from(
  { length: COMMITS },
  (_, index) => `commit ${String(index).repeat(7)}
Author: ${index % 3 ? "Ada Lovelace" : "Grace Hopper"}
Date:   2026-01-01T10:${String(index).padStart(2, "0")}:00Z

    Add part ${index}

10	0	src/part${index % 4}/file${index}.ts
 create mode 100644 src/part${index % 4}/file${index}.ts
`,
).join("\n");

const timeline = (page: Page) => page.getByRole("slider", { name: "Commit" });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

/** Loads the small log above, which draws faster than the real demo. */
async function open(page: Page) {
  await page.route("**/demo-git-log.txt", (route) =>
    route.fulfill({ body: LOG }),
  );
  await page.goto("/repo-visualizer");
  await expect(timeline(page)).toBeVisible();
}

test.describe("Repo Visualizer", () => {
  test("plays by itself, pauses, and steps through commits", async ({
    page,
  }) => {
    await open(page);
    await expect(button(page, "Pause")).toBeVisible();
    await expect
      .poll(() => timeline(page).inputValue().then(Number))
      .toBeGreaterThan(0);

    await button(page, "Pause").click();
    await timeline(page).fill("4");
    await expect(page.getByText("Add part 3", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Statistics")).toContainText("4 files");

    await button(page, "Next commit").click();
    await expect(timeline(page)).toHaveValue("5");
    await page.keyboard.press("ArrowLeft");
    await expect(timeline(page)).toHaveValue("4");
    await expect(button(page, "Play")).toBeVisible();
  });

  test("holds perfectly still while paused", async ({ page }) => {
    test.slow();
    await open(page);
    await timeline(page).fill("6");
    await page.waitForTimeout(500);
    await button(page, "Pause").click();

    // Things find their place after a jump, then nothing moves anymore.
    const canvas = page.locator("canvas").first();
    await expect(async () => {
      const before = await canvas.screenshot();
      await page.waitForTimeout(400);
      expect((await canvas.screenshot()).equals(before)).toBe(true);
    }).toPass({ timeout: 25_000 });
  });

  test("listens to the keyboard", async ({ page }) => {
    await open(page);
    await expect(button(page, "Pause")).toBeVisible();
    await page.keyboard.press("Space");
    await expect(button(page, "Play")).toBeVisible();

    await timeline(page).fill("3");
    await timeline(page).press("Space");
    await expect(button(page, "Pause")).toBeVisible();
    await timeline(page).press("Space");
    await page.keyboard.press("r");
    await expect(timeline(page)).toHaveValue("0");

    const names = page.getByRole("checkbox", { name: "Names" });
    await names.focus();
    await page.keyboard.press("Space");
    await expect(names).not.toBeChecked();
    await expect(button(page, "Play")).toBeVisible();
  });

  test("plays again from the start after the end", async ({ page }) => {
    await open(page);
    await timeline(page).fill(String(COMMITS));
    await expect(button(page, "Play")).toBeVisible();
    await button(page, "Play").click();
    await expect(button(page, "Pause")).toBeVisible();
    await expect
      .poll(() => timeline(page).inputValue().then(Number))
      .toBeLessThan(COMMITS);
  });

  test("colors by person, and follows one", async ({ page }) => {
    await open(page);
    await timeline(page).fill(String(COMMITS));
    await page.getByText("People", { exact: true }).click();
    const ada = page.getByRole("button", { name: /Ada Lovelace/ });
    await expect(ada).toContainText("26");
    await ada.click();

    const badge = page.getByRole("button", {
      name: "Following Ada Lovelace Back to the whole tree",
    });
    await expect(badge).toBeVisible();
    await badge.click();
    await expect(badge).toHaveCount(0);
  });

  test("takes a picture to share", async ({ page }) => {
    await open(page);
    await timeline(page).fill(String(COMMITS));
    await button(page, "Share").click();
    await button(page, "Picture, square").click();

    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: "Repository Snapshot" }),
    ).toBeVisible({ timeout: 15_000 });
    const size = await dialog
      .getByRole("img", { name: /random-webs/ })
      .evaluate(async (image: HTMLImageElement) => {
        await image.decode();
        return [image.naturalWidth, image.naturalHeight];
      });
    expect(size).toEqual([2160, 2160]);
  });

  test("opens a git log, and says so when a file isn't one", async ({
    page,
  }) => {
    await open(page);
    await page.locator("h1 button").click();
    const dialog = page.getByRole("dialog", { name: "Grow your repo" });
    const input = dialog.getByLabel("Choose a log");

    await input.setInputFiles({
      name: "notes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Milk, eggs"),
    });
    await expect(dialog.getByRole("alert")).toContainText("notes.txt");

    // What PowerShell makes of `git log > my-app.txt`.
    const wide = Buffer.from(`\uFEFF${LOG}`, "utf16le");
    await input.setInputFiles({
      name: "my-app.txt",
      mimeType: "text/plain",
      buffer: wide,
    });
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("my-app");
  });

  test("goes back when loading is canceled, or fails", async ({ page }) => {
    await open(page);
    const heading = page.getByRole("heading", { level: 1 });
    const field = page.getByRole("textbox", { name: "GitHub repository" });
    await page.route("**/api/repo-visualizer/**", (route) =>
      route.request().url().endsWith("/slow")
        ? undefined
        : route.fulfill({ status: 404, json: { message: "Not there." } }),
    );

    await page.locator("h1 button").click();
    await field.fill("ada/slow");
    await button(page, "Load repository").click();
    await expect(heading).toBeHidden();
    await button(page, "Cancel").click();
    await expect(heading).toHaveText("random-webs");
    await expect(field).toBeHidden();

    await page.locator("h1 button").click();
    await field.fill("ada/typo");
    await button(page, "Load repository").click();
    await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(
      "Not there.",
    );
    await expect(field).toHaveValue("ada/typo");
  });

  test("explains a missing repository, and offers another", async ({
    page,
  }) => {
    await page.route("**/api/repo-visualizer/nobody/nothing", (route) =>
      route.fulfill({
        status: 404,
        json: { message: "There is no public repository called that." },
      }),
    );
    await page.goto("/repo-visualizer#nobody/nothing");
    await expect(page.getByRole("status")).toContainText(
      "no public repository called that",
    );
    await button(page, "Choose a repository").click();

    const history = {
      name: "Ada/Repo",
      url: "https://github.com/Ada/Repo",
      commits: [
        {
          date: "2026-01-01T00:00:00Z",
          message: "Start",
          author: { id: "ada", name: "ada" },
          changes: [{ kind: "added", path: "README.md" }],
        },
      ],
    };
    const { promise: isReady, resolve: finish } = Promise.withResolvers<void>();
    await page.route("**/api/repo-visualizer/ada/repo", async (route) => {
      await isReady;
      await route.fulfill({ body: `0.5\n1\n${JSON.stringify(history)}\n` });
    });
    await page
      .getByRole("textbox", { name: "GitHub repository" })
      .fill("https://github.com/Ada/Repo");
    await button(page, "Load repository").click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(
      page.getByRole("progressbar", { name: "Loading Ada/Repo" }),
    ).toBeVisible();
    finish();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Ada/Repo",
    );
    expect(new URL(page.url()).hash).toBe("#Ada/Repo");
  });
});

test.describe("Repo Visualizer on a phone", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("fits, and keeps its settings in a sheet", async ({ page }) => {
    await open(page);
    await expect(button(page, "Pause")).toBeInViewport({ ratio: 1 });
    await expect(page.getByText("People", { exact: true })).toBeHidden();
    await button(page, "View").tap();
    const sheet = page.getByRole("complementary", { name: "View" });
    await expect(sheet).toBeInViewport({ ratio: 1 });
    await sheet.getByText("star").tap();
    await expect(sheet.getByRole("radio", { name: "star" })).toBeChecked();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBe(0);
  });
});

test.describe("Repo Visualizer without motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("opens on the finished tree", async ({ page }) => {
    await open(page);
    await expect(button(page, "Play")).toBeVisible();
    await expect(timeline(page)).toHaveValue(String(COMMITS));
  });
});
