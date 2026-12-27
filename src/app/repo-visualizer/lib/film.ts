import type { Size } from "./camera-rig";

/** How long it takes to play a whole history. */
export const FILM_SECONDS = 40;
const FRAMES_PER_SECOND = 60;
const BITS_PER_SECOND = 8_000_000;
/** The best that plays everywhere first. */
const FORMATS = [
  "video/mp4;codecs=avc1.640033",
  "video/mp4",
  "video/webm;codecs=vp9",
  "video/webm",
];

export const canFilm = () =>
  typeof MediaRecorder !== "undefined" &&
  "captureStream" in HTMLCanvasElement.prototype;

/** Records whatever is drawn on its canvas. */
export class Film {
  readonly canvas = document.createElement("canvas");
  readonly context: CanvasRenderingContext2D;
  private readonly recorder: MediaRecorder;
  private readonly parts: Blob[] = [];

  constructor({ width, height }: Size) {
    this.canvas.width = width;
    this.canvas.height = height;
    this.context = this.canvas.getContext("2d")!;
    this.recorder = new MediaRecorder(
      this.canvas.captureStream(FRAMES_PER_SECOND),
      {
        mimeType: FORMATS.find((type) => MediaRecorder.isTypeSupported(type)),
        videoBitsPerSecond: BITS_PER_SECOND,
      },
    );
    this.recorder.addEventListener("dataavailable", ({ data }) =>
      this.parts.push(data),
    );
    this.recorder.start(1000);
  }

  stop(): Promise<Blob> {
    return new Promise((resolve) => {
      const { recorder, parts } = this;
      const type = recorder.mimeType.split(";")[0];
      recorder.addEventListener("stop", () =>
        resolve(new Blob(parts, { type })),
      );
      recorder.stop();
      for (const track of recorder.stream.getTracks()) track.stop();
    });
  }
}
