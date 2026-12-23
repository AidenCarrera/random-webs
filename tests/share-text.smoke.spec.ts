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
