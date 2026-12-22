import { expect, test, type Page } from "@playwright/test";

const enterRoom = async (page: Page) => {
  const enter = page.getByRole("button", { name: "Enter Room" });
  // Retry through hydration: a pre-hydration click is silently dropped.
  await expect(async () => {
    if (await enter.isVisible()) await enter.click({ timeout: 1000 });
    await expect(enter).toBeHidden({ timeout: 1000 });
  }).toPass({ timeout: 20_000 });
};

test.describe("Lo-Fi Pixel Study interactions", () => {
  test("keeps playing when skipping between tracks", async ({ page }) => {
    await page.goto("/lofi-pixel-study", { waitUntil: "domcontentloaded" });
    await enterRoom(page);

    const audio = page.locator("audio").first();
    await expect(page.getByText("Lofi Hip Hop", { exact: true })).toBeVisible();
    await expect
      .poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused))
      .toBe(false);

    await page.getByRole("button", { name: "Next Track" }).click();

    await expect(page.getByText("Lofi Chill", { exact: true })).toBeVisible();
    await expect
      .poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused))
      .toBe(false);
    await expect
      .poll(() =>
        audio.evaluate((element: HTMLAudioElement) =>
          decodeURIComponent(element.currentSrc),
        ),
      )
      .toContain("/lofi-pixel-study/normalized/MondaMusic - Lofi Chill.mp3");

    await page.getByRole("button", { name: "Next Track" }).click();

    await expect(page.getByText("Lofi Music", { exact: true })).toBeVisible();
    await expect
      .poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused))
      .toBe(false);
  });

  test("keeps playing when skipping before a track has loaded", async ({
    page,
  }) => {
    // Hold the audio back so every skip lands while play() is still pending.
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/lofi-pixel-study/normalized/*.mp3", async (route) => {
      await released;
      await route.continue().catch(() => {}); // Skipped tracks are cancelled.
    });

    await page.goto("/lofi-pixel-study", { waitUntil: "domcontentloaded" });
    await enterRoom(page);
    const next = page.getByRole("button", { name: "Next Track" });
    await next.click();
    await expect(page.getByText("Lofi Chill", { exact: true })).toBeVisible();
    await next.click();
    await expect(page.getByText("Lofi Music", { exact: true })).toBeVisible();
    release();

    await expect
      .poll(() =>
        page
          .locator("audio")
          .first()
          .evaluate((element: HTMLAudioElement) => element.currentTime),
      )
      .toBeGreaterThan(0);
    await expect(page.getByTitle("Pause", { exact: true })).toBeVisible();

    await page.getByTitle("Pause", { exact: true }).click();
    await expect(page.getByTitle("Play", { exact: true })).toBeVisible();
  });
});
