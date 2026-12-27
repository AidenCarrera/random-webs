import { expect, test } from "@playwright/test";

import { WEBSITES } from "../src/lib/websites.ts";

test("the developer index stays locked until the password is entered", async ({
  page,
}) => {
  await page.goto("/dev");
  const password = page.getByLabel("Password");
  const heading = page.getByRole("heading", { name: "Website Index" });

  await password.pressSequentially("abc");
  await expect(page.getByText("Incorrect password.")).toBeVisible();
  await expect(password).toHaveValue("");
  await expect(heading).toBeHidden();

  await password.pressSequentially("Olo");
  await expect(heading).toBeVisible();

  await page.reload();
  await expect(heading).toBeVisible();
});

test("the developer index sorts, filters, and opens the first match", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("developer-gate-unlocked", "true"),
  );
  await page.goto("/dev");
  const links = page.getByRole("listitem").getByRole("link");
  await expect(links).toHaveCount(WEBSITES.length);

  await page.getByRole("button", { name: "Newest" }).click();
  const newest = WEBSITES.map(({ lastModified }) => lastModified)
    .sort()
    .reverse();
  await expect(links.locator("time")).toHaveText(newest);

  const search = page.getByRole("searchbox", { name: "Find a website" });
  await search.fill("nothing like this");
  await expect(links).toHaveCount(0);

  await search.fill("magic");
  await expect(links).toHaveCount(1);
  await search.press("Enter");
  await expect(page).toHaveURL("/magic-8-ball", { timeout: 20_000 });
});
