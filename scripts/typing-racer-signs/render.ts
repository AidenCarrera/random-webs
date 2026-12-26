import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { chromium } from "@playwright/test";

/** Draws index.html, which holds every sign of the Typing Racer city. */
const OUTPUT = "public/typing-racer/signs.webp";
const PAGE_URL = "http://signs.test/";
const SIZE = 2048;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: SIZE, height: SIZE },
  });
  // Serves this folder and the fonts without starting a server.
  await page.route(`${PAGE_URL}**`, (route) => {
    const file = new URL(route.request().url()).pathname.slice(1);
    return route.fulfill({
      path: file.startsWith("fonts/")
        ? path.join("public", file)
        : path.join(import.meta.dirname, "index.html"),
    });
  });
  await page.goto(PAGE_URL);
  await page.evaluate(() => document.fonts.ready);

  const png = (await page.screenshot()).toString("base64");
  const webp = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext("2d")!.drawImage(image, 0, 0);
    return canvas.toDataURL("image/webp", 0.82).split(",")[1];
  }, png);

  mkdirSync(path.dirname(OUTPUT), { recursive: true });
  writeFileSync(OUTPUT, Buffer.from(webp, "base64"));
  console.log(`${OUTPUT}: ${readFileSync(OUTPUT).length >> 10} KB`);
} finally {
  await browser.close();
}
