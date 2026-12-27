import { expect, test, type Page } from "@playwright/test";

test("shares under the site's own name", async ({ page }) => {
  await page.addInitScript(() => {
    window.open = (url) => {
      document.documentElement.dataset.sharedUrl = String(url);
      return null;
    };
  });
  await page.goto("/pixel-art");
  await page.getByRole("button", { name: "Save PNG" }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeInViewport({ ratio: 1 });
  await dialog.getByRole("button", { name: "X", exact: true }).click();
  const url = await page.locator("html").getAttribute("data-shared-url");
  expect(new URL(url ?? "").searchParams.get("text")).toBe(
    "Check out this Pixel Art export.",
  );
});

test.describe("saving on a touch device", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  const savePixelArt = async (page: Page) => {
    await page.goto("/pixel-art");
    await page.getByRole("button", { name: "Save PNG" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Download PNG" })
      .click();
  };

  test("hands the PNG to the share sheet", async ({ page }) => {
    await page.addInitScript(() => {
      navigator.canShare = () => true;
      navigator.share = async ({ files, title, text } = {}) => {
        const bitmap = await createImageBitmap(files![0]);
        document.documentElement.dataset.shared = JSON.stringify({
          name: files![0].name,
          title,
          text,
          width: bitmap.width,
        });
      };
    });
    await savePixelArt(page);

    // The enlarged image from the preview, the same one desktop downloads.
    await expect
      .poll(async () =>
        JSON.parse(
          (await page.locator("html").getAttribute("data-shared")) ?? "null",
        ),
      )
      .toEqual({
        name: "pixel-art-16x16.png",
        title: "Pixel Art",
        text: "Check out this Pixel Art export.",
        width: 256,
      });
  });

  test("downloads the PNG when files cannot be shared", async ({ page }) => {
    await page.addInitScript(() => {
      navigator.canShare = () => false;
    });
    const download = page.waitForEvent("download");
    await savePixelArt(page);

    expect((await download).suggestedFilename()).toBe("pixel-art-16x16.png");
  });
});
