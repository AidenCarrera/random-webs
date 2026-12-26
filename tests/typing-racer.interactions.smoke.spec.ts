import { expect, test } from "@playwright/test";

test("a race counts mistakes and keeps the record", async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.goto("/typing-racer");
  // Drawing the city without a GPU takes longer than the countdown.
  await page.clock.pauseAt(60_000);
  await expect(page.getByRole("button", { name: /^RIVAL/ })).toBeDisabled();
  await page.getByRole("button", { name: "Launch race" }).dblclick();

  const field = page.getByRole("textbox");
  const text = (await field.getAttribute("aria-label"))!.replace("Type: ", "");
  await expect(field).toBeFocused();
  await field.press("T");
  await expect(field).toHaveValue("");
  for (const count of ["3", "2", "1"]) {
    await expect(page.getByText(count, { exact: true })).toBeVisible();
    await page.clock.fastForward(1000);
  }

  await field.press("#");
  await field.pressSequentially(text.slice(0, 2));
  await field.press("Home");
  await field.pressSequentially(text.slice(2, -1));
  await page.clock.fastForward(20_000);
  await field.press(text.at(-1)!);

  const results = page.getByRole("region", { name: "Results" });
  await expect(results).toContainText("New record!");
  await expect(results).toContainText("99% accurate, with 1 mistake");

  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("button", { name: /^RIVAL/ })).toBeEnabled();
  await page.reload();
  await expect(page.getByText(/^Your record: \d+ WPM/)).toBeVisible();
});

test("the keys on the menu work on a real keyboard", async ({ page }) => {
  await page.goto("/typing-racer");
  const twoLaps = page.getByRole("button", { name: "2 laps" });
  // The page only listens once it's hydrated.
  await expect(async () => {
    await page.keyboard.press("2");
    await expect(twoLaps).toHaveAttribute("aria-pressed", "true", {
      timeout: 500,
    });
  }).toPass();

  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(twoLaps).toHaveAttribute("aria-pressed", "true");
});

test("the music loops from the first click until it's muted", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      Object.assign(window, { music: this });
      return play.call(this);
    };
  });
  const getMusic = () =>
    page.evaluate(() => {
      const { music } = window as { music?: HTMLAudioElement };
      return music && { loop: music.loop, paused: music.paused };
    });

  await page.goto("/typing-racer");
  await page.getByRole("button", { name: "2 laps" }).click();
  await expect.poll(getMusic).toEqual({ loop: true, paused: false });
  await page.getByRole("button", { name: "Mute music" }).click();
  await expect.poll(getMusic).toEqual({ loop: true, paused: true });
  await page.getByRole("button", { name: "Play music" }).click();
  await expect.poll(getMusic).toEqual({ loop: true, paused: false });
});
