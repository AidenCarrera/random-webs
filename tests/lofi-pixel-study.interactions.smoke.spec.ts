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
});
