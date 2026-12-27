import { expect, test, type Page } from "@playwright/test";

const SAMPLE_RATE = 44100;

/** A short beep as a WAV file, to stand in for someone's own sound. */
function createWav(seconds = 0.2) {
  const frames = Math.round(SAMPLE_RATE * seconds);
  const file = Buffer.alloc(44 + frames * 2);
  file.write("RIFF", 0);
  file.writeUInt32LE(36 + frames * 2, 4);
  file.write("WAVEfmt ", 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(1, 22);
  file.writeUInt32LE(SAMPLE_RATE, 24);
  file.writeUInt32LE(SAMPLE_RATE * 2, 28);
  file.writeUInt16LE(2, 32);
  file.writeUInt16LE(16, 34);
  file.write("data", 36);
  file.writeUInt32LE(frames * 2, 40);
  for (let i = 0; i < frames; i++) {
    file.writeInt16LE(Math.sin(i / 12) * 20000, 44 + i * 2);
  }
  return file;
}

const step = (page: Page, track: string, number: number) =>
  page
    .getByRole("region", { name: "Tracks" })
    .getByRole("button", { name: `${track}, step ${number}`, exact: true });

async function start(page: Page, style: string) {
  await page.goto("/beat-maker");
  await page.getByRole("button", { name: style }).click();
  await expect(page.getByRole("region", { name: "Tracks" })).toBeVisible();
}

const startFromScratch = (page: Page) => start(page, "Start from scratch");

test("plays a style right away, and counts along", async ({ page }) => {
  await start(page, "House");
  await expect(
    page.getByRole("button", { name: "Stop", exact: true }),
  ).toBeVisible();
  await expect(step(page, "Kick", 1)).toHaveAttribute("aria-pressed", "true");
  const position = page.getByLabel("Position");
  await expect(position).toHaveText(/^1\.[234]$/);

  await page.keyboard.press("Space");
  await expect(
    page.getByRole("button", { name: "Play", exact: true }),
  ).toBeVisible();
  await expect(position).toHaveText("1.1");
});

test("stays on time while the page is frozen", async ({ page }) => {
  // Taps the speakers from inside the audio thread.
  await page.addInitScript(() => {
    const code = `registerProcessor("tap", class extends AudioWorkletProcessor {
      blocks = [];
      constructor() {
        super();
        this.port.onmessage = () => this.port.postMessage(this.blocks);
      }
      process([[left]]) {
        if (left) this.blocks.push(left.slice());
        return true;
      }
    })`;
    const { connect } = AudioNode.prototype;
    AudioNode.prototype.connect = function (this: AudioNode, ...args: never[]) {
      const context = this.context as AudioContext;
      const url = URL.createObjectURL(
        new Blob([code], { type: "text/javascript" }),
      );
      void context.audioWorklet.addModule(url).then(() => {
        const tap = new AudioWorkletNode(context, "tap");
        Reflect.apply(connect, this, [tap]);
        Object.assign(window, { tap });
      });
      return Reflect.apply(connect, this, args);
    } as typeof connect;
  });

  await startFromScratch(page);
  for (const number of [1, 5, 9, 13]) await step(page, "Kick", number).click();
  await page.waitForFunction(() => "tap" in window);
  await page.keyboard.press("Space");

  const { samples, sampleRate } = await page.evaluate(async () => {
    const { tap } = window as unknown as { tap: AudioWorkletNode };
    await new Promise((resolve) => setTimeout(resolve, 300));
    // Nothing on the page can run for over three beats.
    const end = performance.now() + 1600;
    while (performance.now() < end);
    const blocks = await new Promise<Float32Array[]>((resolve) => {
      tap.port.onmessage = ({ data }) => resolve(data);
      tap.port.postMessage("");
    });
    return {
      samples: blocks.flatMap((block) => [...block]),
      sampleRate: tap.context.sampleRate,
    };
  });

  const onsets: number[] = [];
  samples.forEach((sample, frame) => {
    const isLoud = Math.abs(sample) > 0.02;
    const last = onsets.at(-1) ?? -Infinity;
    if (isLoud && frame - last > sampleRate * 0.4) onsets.push(frame);
  });
  expect(onsets.length).toBeGreaterThanOrEqual(4);
  const beat = sampleRate / 2;
  for (const onset of onsets) {
    const beats = (onset - onsets[0]) / beat;
    // Within a couple of frames, a tiny part of a millisecond.
    expect(Math.abs(beats - Math.round(beats)) * beat).toBeLessThan(4);
  }
});

test("draws steps, undoes them, and keeps them after a reload", async ({
  page,
}) => {
  await startFromScratch(page);
  await step(page, "Hats", 1).hover();
  await page.mouse.down();
  await step(page, "Hats", 4).hover();
  await page.mouse.up();
  const lit = page.locator("[data-row] [data-step][aria-pressed=true]");
  await expect(lit).toHaveCount(4);

  await step(page, "Hats", 2).click();
  await expect(lit).toHaveCount(3);
  await page.keyboard.press("Control+z");
  await expect(lit).toHaveCount(4);
  await page.keyboard.press("Control+Shift+Z");
  await expect(lit).toHaveCount(3);

  await step(page, "Kick", 1).click();
  await page.reload();
  await expect(lit).toHaveCount(4);
  await expect(step(page, "Kick", 1)).toHaveAttribute("aria-pressed", "true");
});

test("gets around the steps with the arrow keys", async ({ page }) => {
  await startFromScratch(page);
  await step(page, "Kick", 1).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await expect(step(page, "Snare", 2)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(step(page, "Snare", 2)).toHaveAttribute("aria-pressed", "true");
});

test("uses someone's own sound like any other, even after a reload", async ({
  page,
}) => {
  await startFromScratch(page);
  const sounds = page.getByRole("region", { name: "Sounds" });
  if (!(await sounds.isVisible())) {
    await page.getByRole("button", { name: "Sounds" }).click();
  }
  await page.getByLabel("Sound files").setInputFiles({
    name: "My_Snare hit.wav",
    mimeType: "audio/wav",
    buffer: createWav(),
  });
  await expect(page.getByRole("status")).toContainText("My Snare hit");
  await expect(sounds.getByLabel(/^Kind of sound/)).toHaveValue("snare");
  await sounds.getByRole("button", { name: "Add My Snare hit" }).click();
  await step(page, "My Snare hit", 5).click();

  await page.reload();
  await expect(step(page, "My Snare hit", 5)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Play My Snare hit" }).click();
  // The waveform only shows up when the file could be read again.
  await expect(
    page
      .getByRole("region", { name: "Sound", exact: true })
      .locator("path[d^='M0']")
      .first(),
  ).toBeVisible();
});

test("mixes patterns in a jam, and adds the mix to the song", async ({
  page,
}) => {
  await start(page, "Trap");
  const view = page.getByRole("group", { name: "View" });
  await view.getByRole("button", { name: "Jam" }).click();
  const hats = page.getByRole("button", { name: "Hats, pattern B" });
  await hats.click();
  await expect(hats).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: "Hats, pattern A" }),
  ).toHaveAttribute("aria-pressed", "false");
  // It waits for the bar line, and then it's in.
  await expect(hats).not.toHaveAttribute("data-waiting", "true");

  await page.getByRole("button", { name: "Add to song" }).click();
  await view.getByRole("button", { name: "Song" }).click();
  await expect(page.locator("[data-section]")).toHaveCount(8);
  const kick = page.getByRole("button", { name: "Kick in section 2" });
  await kick.click();
  await expect(kick).toHaveAttribute("aria-pressed", "false");
});

test("saves a WAV file", async ({ page }) => {
  await startFromScratch(page);
  await step(page, "Kick", 1).click();
  await page.getByRole("button", { name: "Export" }).click();
  const dialog = page.getByRole("dialog", { name: "Export" });
  await dialog.getByRole("button", { name: /^This pattern/ }).click();
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Save as WAV" }).click();
  expect((await download).suggestedFilename()).toBe("Untitled.wav");
  await expect(dialog).toBeHidden();
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 664 },
    hasTouch: true,
    isMobile: true,
  });

  test("makes a beat with big pads", async ({ page }) => {
    await startFromScratch(page);
    const steps = page.getByRole("region", { name: "Steps", exact: true });
    await step(page, "Snare", 1).tap();
    const pad = steps.getByRole("button", { name: "Snare, step 5" });
    await pad.tap();
    await expect(pad).toHaveAttribute("aria-pressed", "true");
    await expect(step(page, "Snare", 5)).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Both thumbs at once, and one of them slides on to the next pad.
    const [left, right, next] = await Promise.all(
      [9, 11, 12].map((number) =>
        steps
          .getByRole("button", { name: `Snare, step ${number}`, exact: true })
          .boundingBox(),
      ),
    );
    const cdp = await page.context().newCDPSession(page);
    const touch = (
      type: "touchStart" | "touchMove" | "touchEnd",
      boxes: (typeof left)[],
    ) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: boxes.map((box, id) => ({
          id,
          x: box!.x + box!.width / 2,
          y: box!.y + box!.height / 2,
        })),
      });
    await touch("touchStart", [left, right]);
    await touch("touchMove", [left, next]);
    await touch("touchEnd", []);
    for (const number of [9, 11, 12]) {
      await expect(step(page, "Snare", number)).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    }

    // Everything has to fit without the page itself scrolling.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBe(0);
  });
});
