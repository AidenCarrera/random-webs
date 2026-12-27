import { expect, test } from "@playwright/test";

test.describe("Olo Terminal interactions", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/olo-terminal", { waitUntil: "domcontentloaded" });

    // The boot log only fills once its handlers are attached.
    await expect(page.getByText("OLO-BIOS")).toBeVisible();
    await expect(page.getByText("CPU: OloCore")).toBeVisible();
    await page.keyboard.press("a");
    await expect(
      page.getByText("OLO_SHELL_V2.0", { exact: true }),
    ).toBeVisible();
    await expect(page.getByLabel("Terminal command")).toHaveValue("");
  });

  test("runs commands, completes them, and browses the history", async ({
    page,
  }) => {
    const input = page.getByLabel("Terminal command");
    const output = page.getByRole("log");

    await input.fill("echo saved > note.txt && cat note.txt");
    await input.press("Enter");
    await expect(output.getByText("saved", { exact: true })).toBeVisible();

    await input.fill("cat no");
    await input.press("Tab");
    await expect(input).toHaveValue("cat note.txt ");
    await input.press("Enter");

    await input.press("ArrowUp");
    await input.press("ArrowUp");
    await expect(input).toHaveValue("echo saved > note.txt && cat note.txt");
    await input.press("ArrowDown");
    await expect(input).toHaveValue("cat note.txt ");
  });

  test("hides the sudo password", async ({ page }) => {
    await page.getByLabel("Terminal command").fill("sudo whoami");
    await page.getByLabel("Terminal command").press("Enter");
    await page.getByLabel("Password").fill("hunter2");
    await page.getByLabel("Password").press("Enter");

    const output = page.getByRole("log");
    await expect(output.getByText("root", { exact: true })).toBeVisible();
    await expect(output).not.toContainText("hunter2");
  });
});
