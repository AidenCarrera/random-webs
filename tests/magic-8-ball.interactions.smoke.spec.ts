import { expect, test } from "@playwright/test";

import { BALLS } from "../src/app/magic-8-ball/lib/balls.ts";

// Drawing without a graphics card is slow, and slower the bigger it is.
test.use({ viewport: { width: 500, height: 500 } });

test("answers a question, in the mood of the ball", async ({ page }) => {
  // Skips the shaking.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/magic-8-ball");
  await expect(page.getByRole("heading")).toHaveText("Magic Eight Ball");

  const answer = page.locator("main").getByRole("status");
  const question = page.getByRole("textbox", { name: "Your question" });
  const getAnswers = (mood: string) =>
    BALLS.find((ball) => ball.mood === mood)!.answers;

  await question.fill("Will this pass?");
  await question.press("Enter");
  await expect(answer).not.toBeEmpty({ timeout: 20_000 });
  expect(getAnswers("Classic")).toContain(await answer.textContent());

  // A new question puts the ball back down.
  await question.fill("Are you sure?");
  await expect(answer).toBeEmpty();

  await page.getByRole("button", { name: "Blunt" }).click();
  await expect(page.getByRole("heading")).toHaveText("Magic Three Ball");
  await page.getByRole("button", { name: "Shake" }).click();
  await expect(answer).not.toBeEmpty({ timeout: 20_000 });
  expect(getAnswers("Blunt")).toContain(await answer.textContent());
});
