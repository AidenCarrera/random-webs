import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { chromium } from "@playwright/test";

const HELP = `Usage: pnpm render:telegraph [options]

Render the Morse Code telegraph with the lamp off and on, for desktop and
mobile. Needs Chrome, a GPU, uv, and an internet connection.

Options:
  --output-dir <path>  Output directory (default: public/morse-code)
  --samples <count>    Samples per pixel; about 20 is enough for a preview
                       (default: 80)
  -h, --help           Show this help message`;

const IMAGES = [
  { name: "off", layout: "desktop", isOn: false, scale: 1.8 },
  { name: "on", layout: "desktop", isOn: true, scale: 1.8 },
  { name: "off-mobile", layout: "mobile", isOn: false, scale: 2.6 },
  { name: "on-mobile", layout: "mobile", isOn: true, scale: 2.6 },
];

const SCENE_URL = "http://telegraph.test/";
const FONT = "public/fonts/courier-prime-700-normal-latin.woff2";

function denoise(png: Buffer, destination: string) {
  const { error, status } = spawnSync(
    "uv",
    ["run", path.join(import.meta.dirname, "denoise.py"), destination],
    { input: png, stdio: ["pipe", "inherit", "inherit"], windowsHide: true },
  );
  if (error) {
    throw new Error(`Could not run uv. Is it installed? (${error.message})`);
  }
  if (status !== 0) throw new Error("Denoising failed.");
}

async function renderImages(outputDirectory: string, samples: number) {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-gpu"],
  });

  try {
    const page = await browser.newPage();
    page.on("pageerror", (error) => console.error(error));

    // Serves this folder without starting a server.
    await page.route(`${SCENE_URL}**`, (route) => {
      const file = new URL(route.request().url()).pathname.slice(1);
      return route.fulfill({
        path:
          file === "font.woff2"
            ? FONT
            : path.join(import.meta.dirname, file || "index.html"),
      });
    });
    await page.goto(SCENE_URL);
    await page.waitForFunction("globalThis.renderTelegraph");

    for (const { name, ...options } of IMAGES) {
      const destination = path.join(outputDirectory, `${name}.webp`);
      console.log(`Rendering ${destination}`);
      const url = await page.evaluate<string>(
        `renderTelegraph(${JSON.stringify({ ...options, samples })})`,
      );
      denoise(Buffer.from(url.split(",")[1], "base64"), destination);
    }
  } finally {
    await browser.close();
  }
}

const { values } = parseArgs({
  options: {
    "output-dir": { type: "string", default: "public/morse-code" },
    samples: { type: "string", default: "80" },
    help: { type: "boolean", short: "h" },
  },
});

if (values.help) {
  console.log(HELP);
} else {
  const samples = Number(values.samples);
  if (!Number.isInteger(samples) || samples < 1) {
    throw new Error("--samples must be a whole number above 0.");
  }
  const outputDirectory = path.resolve(values["output-dir"]);
  mkdirSync(outputDirectory, { recursive: true });
  await renderImages(outputDirectory, samples);
}
