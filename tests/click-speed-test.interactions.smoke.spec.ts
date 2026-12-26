import { expect, test } from "@playwright/test";

test("counts a run, keeps the record, and rests before the next one", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/click-speed-test");

  await page.getByRole("button", { name: /^5s/ }).click();
  const button = page.getByRole("button", { name: "START 5 seconds" });
  const running = page.getByRole("button", { name: /clicks$/ });
  const finished = page.getByRole("button", { name: /Go again$/ });

  await button.click();
  await running.click({ clickCount: 7 });
  await expect(running).toHaveText("8clicks");

  await page.clock.fastForward(5100);
  await expect(finished).toHaveText("8Go again");
  await expect(page.getByText("New record!")).toBeVisible();
  await expect(page.getByText("1.6 CPS").first()).toBeVisible();

  // Clicks that come too late don't start another run.
  await finished.click();
  await expect(finished).toHaveText("8Go again");

  await page.clock.fastForward(2000);
  await finished.click();
  await expect(running).toHaveText("1clicks");
  await page.clock.fastForward(5100);
  await expect(page.getByText("7 behind your best.")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: /^5s/ })).toHaveText(
    "5s1.6 CPS",
  );
});

test("counts the space bar, but not a key that's held down", async ({
  page,
}) => {
  await page.goto("/click-speed-test");
  // Also waits until the page listens.
  await page.getByRole("button", { name: /^30s/ }).click();

  const running = page.getByRole("button", { name: /clicks$/ });
  await page.keyboard.press("Space");
  await page.keyboard.down("Space");
  await page.keyboard.down("Space");
  await page.keyboard.up("Space");
  await expect(running).toHaveText("2clicks");

  await running.focus();
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(running).toHaveText("3clicks");
});

test("ends survival when the ring ran out, even in a hidden tab", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/click-speed-test");
  await page.getByRole("button", { name: /^Survival/ }).click();
  await page.getByRole("button", { name: "START Survival" }).click();

  await page.clock.fastForward(600_000);
  await expect(page.getByRole("button", { name: "1 Go again" })).toBeVisible();
  await expect(page.getByText("0.4 CPS").first()).toBeVisible();
});

test("starts over when the saved data is damaged", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "click-speed-test-progress",
      JSON.stringify({ records: { 5: { clicks: 40 } }, recent: [null] }),
    ),
  );
  await page.goto("/click-speed-test");
  await expect(page.getByRole("button", { name: /^START/ })).toBeVisible();
});
