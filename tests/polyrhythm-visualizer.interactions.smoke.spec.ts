import { expect, test, type Page } from "@playwright/test";

const CYCLE_SECONDS = (60 / 220) * 4;

declare global {
  interface Window {
    beatTimes: number[];
  }
}

const getTimes = (page: Page) => page.evaluate(() => window.beatTimes);

test.beforeEach(async ({ page }) => {
  // Every click is one oscillator, so this hears exactly when beats play.
  await page.addInitScript(() => {
    window.beatTimes = [];
    const { start } = OscillatorNode.prototype;
    OscillatorNode.prototype.start = function (time = 0) {
      window.beatTimes.push(time);
      return start.call(this, time);
    };
  });
  await page.goto("/polyrhythm-visualizer");
  // Dragging the slider must not keep the space bar to itself afterwards.
  const tempo = page.getByRole("slider", { name: "Tempo" });
  await tempo.click();
  await expect(tempo).not.toBeFocused();
  await tempo.fill("220");
  await tempo.blur();
});

test("keeps every beat on the grid, even after a pause", async ({ page }) => {
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect
    .poll(async () => (await getTimes(page)).length)
    .toBeGreaterThan(8);

  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
  const played = (await getTimes(page)).length;
  await page.keyboard.press("Space");
  await expect
    .poll(async () => (await getTimes(page)).length)
    .toBeGreaterThan(played + 8);

  // The picture has to keep moving as well.
  const canvas = page.getByRole("img", { name: /beats around a cycle/ });
  const getPicture = () =>
    canvas.evaluate((element) => (element as HTMLCanvasElement).toDataURL());
  const picture = await getPicture();
  await page.waitForTimeout(CYCLE_SECONDS * 400);
  expect(await getPicture()).not.toBe(picture);

  const times = await getTimes(page);
  for (const time of times) {
    // Three against four only ever lands on twelfths.
    const twelfths = ((time - times[0]) / CYCLE_SECONDS) * 12;
    expect(twelfths).toBeCloseTo(Math.round(twelfths), 6);
  }
});

test("adds and removes rhythms, but never the last one", async ({ page }) => {
  const ratio = page.getByRole("heading", { level: 1 }).locator("+ p");
  const seven = page.getByRole("button", { name: "7 beats per cycle" });
  await expect(ratio).toHaveText("34");

  await seven.click();
  await expect(ratio).toHaveText("347");
  for (const key of ["3", "4", "7"]) await page.keyboard.press(key);
  await expect(ratio).toHaveText("7");
  await expect(seven).toHaveAttribute("aria-pressed", "true");
});

test("silences a beat that is tapped", async ({ page }) => {
  await page.getByRole("button", { name: "3 beats per cycle" }).click();

  // The first beat is at the top of the circle, straight above the middle.
  const canvas = page.getByRole("img", { name: /beats around a cycle/ });
  const x = page.viewportSize()!.width / 2;
  let y = 0;
  await expect(async () => {
    y = y > 200 ? 0 : y + 10;
    await page.mouse.move(x, y);
    await expect(canvas).toHaveCSS("cursor", "pointer", { timeout: 50 });
  }).toPass({ intervals: [0] });
  await page.mouse.click(x, y);

  await page.getByRole("button", { name: "Play" }).click();
  await expect
    .poll(async () => (await getTimes(page)).length)
    .toBeGreaterThan(6);
  const times = await getTimes(page);
  const gaps = times
    .slice(1, 7)
    .map((time, index) =>
      Math.round(((time - times[index]) / CYCLE_SECONDS) * 4),
    );
  expect(gaps).toEqual([1, 1, 2, 1, 1, 2]);
});
