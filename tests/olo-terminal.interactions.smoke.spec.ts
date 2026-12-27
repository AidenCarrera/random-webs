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

  test("changes themes and toggles Matrix mode", async ({ page }) => {
    const input = page.getByLabel("Terminal command");
    const terminal = page.locator("main > div");

    await page.getByRole("button", { name: "Open settings" }).click();
    await page.getByRole("button", { name: "Amber" }).click();
    await expect(terminal).toHaveCSS("background-color", "rgb(23, 19, 15)");
    await expect(page.getByRole("button", { name: "Amber" })).toBeHidden();

    await input.fill("matrix");
    await input.press("Enter");
    await expect(page.getByText("Wake up, Neo...")).toBeVisible();
    await expect(page.locator("canvas")).toBeVisible();

    await input.fill("theme ice");
    await input.press("Enter");
    await expect(page.locator("canvas")).toBeHidden();
    await expect(terminal).toHaveCSS("background-color", "rgb(16, 24, 32)");
  });

  test("reboots after a kernel panic", async ({ page }) => {
    await page.clock.install();
    const input = page.getByLabel("Terminal command");
    await input.fill("rm -rf / --no-preserve-root");
    await input.press("Enter");
    await expect(page.getByText("SYSTEM KERNEL PANIC")).toBeVisible();

    await page.clock.fastForward(5000);
    await expect(page.getByText("skip boot sequence")).toBeVisible();
  });
});
