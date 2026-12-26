import { expect, test, type Page } from "@playwright/test";

const clickButton = (name: string) => (page: Page) =>
  page.getByRole("button", { name, exact: true }).first().click();

// Sites that rely on ExportPreviewModal's default share text.
const SITES: {
  path: string;
  title: string;
  hashtag: string;
  openExport: (page: Page) => Promise<void>;
}[] = [
  {
    path: "/ascii-vision",
    title: "ASCII Vision",
    hashtag: "#ASCIIVision",
    openExport: async (page) => {
      await page
        .locator('input[type="file"]')
        .setInputFiles("public/apple-touch-icon.png");
      await clickButton("Download PNG")(page);
    },
  },
  {
    path: "/hypno-spiral",
    title: "Hypno Spiral",
    hashtag: "#HypnoSpiral",
    openExport: async (page) => {
      await clickButton("Open settings menu")(page);
      await clickButton("Download PNG")(page);
    },
  },
  {
    path: "/mandala-maker",
    title: "Mandala Maker",
    hashtag: "#MandalaMaker",
    openExport: clickButton("Download"),
  },
  {
    path: "/pixel-art",
    title: "Pixel Art",
    hashtag: "#PixelArt",
    openExport: clickButton("Save PNG"),
  },
  {
    path: "/solar-system",
    title: "Solar System",
    hashtag: "#SolarSystem",
    openExport: clickButton("Download PNG"),
  },
  {
    path: "/zen-garden",
    title: "Zen Garden",
    hashtag: "#ZenGarden",
    openExport: (page) => page.getByTitle("Download Garden as Image").click(),
  },
];

for (const { path, title, hashtag, openExport } of SITES) {
  test(`${path} shares its own name`, async ({ page }) => {
    await page.addInitScript(() => {
      window.open = (url) => {
        document.documentElement.dataset.sharedUrl = String(url);
        return null;
      };
    });
    await page.goto(path);
    await openExport(page);

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeInViewport({ ratio: 1 });

    const shareVia = async (name: string) => {
      await dialog.getByRole("button", { name, exact: true }).click();
      const url = await page.locator("html").getAttribute("data-shared-url");
      return new URL(url ?? "").searchParams;
    };

    expect((await shareVia("X")).get("text")).toBe(
      `Check out this ${title} export.`,
    );
    expect((await shareVia("Facebook")).get("hashtag")).toBe(hashtag);
  });
}

test.describe("saving on a touch device", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  const savePixelArt = async (page: Page) => {
    await page.goto("/pixel-art");
    await clickButton("Save PNG")(page);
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
