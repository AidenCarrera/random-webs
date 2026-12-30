import { expect, test } from "@playwright/test";

test("sounds an alarm when time runs out, until reset", async ({ page }) => {
  await page.clock.install();
  await page.goto("/focus-timer");
  const alarm = page.locator("audio");
  const hasPlayed = () =>
    alarm.evaluate((audio: HTMLAudioElement) => audio.played.length > 0);

  await page.getByRole("button", { name: "5 min", exact: true }).click();
  await page.getByRole("button", { name: "Start" }).click();
  await page.clock.fastForward("04:50");
  await expect(page).toHaveTitle("00:10 - Focus");
  expect(await hasPlayed()).toBe(false);

  await page.clock.fastForward("00:11");
  await expect(page).toHaveTitle("Time's up - Focus");
  await expect.poll(hasPlayed).toBe(true);

  await page.getByRole("button", { name: "Reset" }).click();
  await expect(alarm).toHaveJSProperty("paused", true);
});
