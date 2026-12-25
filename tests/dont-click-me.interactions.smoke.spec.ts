import { expect, test } from "@playwright/test";

test("every trick can be beaten, all the way to the end", async ({ page }) => {
  await page.clock.install();
  await page.goto("/dont-click-me");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });

  await button("Don't click me").click();
  await button("I said don't").click();
  await button("Stop that").click();
  await button("This is your last warning").click();
  // These won't sit still long enough for a real click.
  await button("Get away from me").dispatchEvent("click");
  await button("You can't see me").click();

  // Falling for a decoy changes nothing but their places.
  await button("Don't lick me").click();
  await button("Don't click me").click();
  await button("I'm not here").dispatchEvent("click");
  await button("Whee").dispatchEvent("click");

  for (let i = 0; i < 4; i++) await button("Glass").click();
  await button("You broke it").click();

  await button("Fine. Click me").click();
  await expect(button("Ha. You can't help it")).toBeVisible();
  for (const line of [
    "Go on. Click me",
    "Click me. Please",
    "I'm begging you",
  ]) {
    await page.clock.fastForward(2300);
    await expect(button(line)).toBeVisible();
  }
  await page.clock.fastForward(2300);
  await button("Nobody home").dispatchEvent("click");

  // Letting go too early starts the last one over.
  const last = button("Don't you dare hold me down");
  await last.hover();
  await page.mouse.down();
  await page.clock.fastForward(1000);
  await page.mouse.up();
  await expect(last).toBeVisible();
  await page.mouse.down();
  for (let i = 0; i < 4; i++) await page.clock.fastForward(850);

  await expect(page.getByText("You were told not to 13 times.")).toBeVisible();
  await button("Don't turn it back on").click();
  await expect(button("Not you again")).toBeVisible();
});
