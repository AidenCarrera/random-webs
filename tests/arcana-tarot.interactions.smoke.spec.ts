import { expect, test } from "@playwright/test";

test("a reading, from choosing the cards to their meaning", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/arcana-tarot");
  await page.getByRole("button", { name: "Consult the cards" }).click();

  const deck = page.getByRole("group", { name: "The deck" });
  const getCard = (number: number) =>
    deck.getByRole("button", { name: `Card ${number}`, exact: true });
  await expect(page.getByText("Choose three cards")).toBeVisible();
  // No other card lies on top of the last one.
  await getCard(22).click();
  await expect(page.getByText("Choose two more")).toBeVisible();
  await getCard(3).press("Enter");
  await getCard(9).press("Enter");
  await expect(deck).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Reveal Past card" }),
  ).toBeFocused();

  const drawAgain = page.getByRole("button", { name: "Draw again" });
  await expect(drawAgain).toBeHidden();
  await page.getByRole("button", { name: "Reveal Past card" }).click();
  await page.getByRole("button", { name: "Reveal Present card" }).click();
  await page.getByRole("button", { name: "Reveal Future card" }).press("Enter");

  const details = page.getByRole("button", { name: /^View details for / });
  await expect(details).toHaveCount(3);
  await details.first().click();
  await expect(page.getByRole("dialog")).toContainText("Sacred Symbols");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  await drawAgain.click();
  await expect(page.getByText("Choose three cards")).toBeVisible();
});
