import { expect, test, type Page } from "@playwright/test";

// The alarm and the purr have their own players.
const findRadio = (page: Page) =>
  page.getByRole("region", { name: "Radio" }).locator("audio");

const enterRoom = async (page: Page) => {
  const enter = page.getByRole("button", { name: "Enter room" });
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

    const audio = findRadio(page);
    await expect(page.getByText("Lofi Hip Hop", { exact: true })).toBeVisible();
    await expect
      .poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused))
      .toBe(false);

    await page.getByRole("button", { name: "Next track" }).click();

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

    await page.getByRole("button", { name: "Next track" }).click();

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
    const next = page.getByRole("button", { name: "Next track" });
    await next.click();
    await expect(page.getByText("Lofi Chill", { exact: true })).toBeVisible();
    await next.click();
    await expect(page.getByText("Lofi Music", { exact: true })).toBeVisible();
    release();

    await expect
      .poll(() =>
        findRadio(page).evaluate(
          (element: HTMLAudioElement) => element.currentTime,
        ),
      )
      .toBeGreaterThan(0);

    await page.getByRole("button", { name: "Pause" }).click();
    await expect(
      page.getByRole("button", { name: "Play", exact: true }),
    ).toBeVisible();
  });

  test("loops the playlist, even after the page data refreshes", async ({
    page,
  }) => {
    await page.goto("/lofi-pixel-study", { waitUntil: "domcontentloaded" });
    await enterRoom(page);
    await page.getByRole("button", { name: "Tracks", exact: true }).click();
    await page.getByRole("button", { name: "Lofi Girl" }).click();

    const audio = findRadio(page);
    const expectPlaying = (file: string) =>
      expect
        .poll(() =>
          audio.evaluate((element: HTMLAudioElement, name) => {
            const isTrack = decodeURIComponent(element.currentSrc).endsWith(
              name,
            );
            return isTrack && !element.paused && element.currentTime > 0;
          }, file),
        )
        .toBe(true);
    const finishTrack = () =>
      audio.evaluate((element: HTMLAudioElement) => {
        element.currentTime = element.duration - 0.5;
      });

    await expectPlaying("Watermello - Lofi Girl.mp3");
    await finishTrack();
    await expectPlaying("Apalon Beats - Lofi Music.mp3");

    // The refresh hands the page a new list of tracks.
    const refreshed = page.waitForResponse((response) =>
      Boolean(response.request().headers()["rsc"]),
    );
    await page.evaluate(() =>
      (
        window as unknown as { next: { router: { refresh(): void } } }
      ).next.router.refresh(),
    );
    await (await refreshed).finished();
    await page.waitForTimeout(500);
    await finishTrack();
    await expectPlaying("Fassounds - Good Night Lofi.mp3");
  });

  test("a finished focus session earns a cup and leads to a break", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto("/lofi-pixel-study");
    await page.getByRole("button", { name: "Enter room" }).click();

    const timer = page.getByRole("timer");
    await page.getByRole("button", { name: "Longer" }).click();
    await expect(timer).toHaveText("30:00");
    await page.getByRole("button", { name: "Start" }).click();
    await page.clock.fastForward("29:30");
    await expect(timer).toHaveText("0:30");
    await expect(page).toHaveTitle("0:30 - Focus");

    await page.clock.fastForward("00:31");
    await expect(timer).toHaveText("5:00");
    await expect(
      page.getByRole("img", { name: "Focus sessions finished: 1" }),
    ).toBeVisible();
    await expect(page).toHaveTitle("Lofi Pixel Study");
  });

  test("remembers the room and switches its lamps", async ({ page }) => {
    await page.goto("/lofi-pixel-study");
    await enterRoom(page);
    await page.getByRole("button", { name: "Room", exact: true }).click();
    await page.getByRole("button", { name: "Quiet Café" }).click();
    await page.keyboard.press("Escape");

    const lamp = page.getByRole("button", { name: "Lamp 2" });
    await expect(lamp).toHaveAttribute("aria-pressed", "true");
    await lamp.click();
    await expect(lamp).toHaveAttribute("aria-pressed", "false");

    await page.reload();
    await expect(page.getByRole("img", { name: "Quiet Café" })).toBeVisible();
  });
});
