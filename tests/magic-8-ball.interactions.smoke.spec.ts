import { expect, test } from "@playwright/test";

import { BALLS } from "../src/app/magic-8-ball/lib/balls.ts";

// Drawing without a graphics card is slow, and slower the bigger it is.
test.use({ viewport: { width: 500, height: 500 } });

test("answers a question", async ({ page }) => {
  // Skips the shaking.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/magic-8-ball");
  const answer = page.locator("main").getByRole("status");
  const question = page.getByRole("textbox", { name: "Your question" });

  await question.fill("Will this pass?");
  await question.press("Enter");
  await expect(answer).not.toBeEmpty();
  expect(BALLS[0].answers).toContain(await answer.textContent());

  // A new question puts the ball back down.
  await question.fill("Are you sure?");
  await expect(answer).toBeEmpty();
});
