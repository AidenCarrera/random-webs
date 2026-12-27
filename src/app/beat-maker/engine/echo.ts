import { DelayLine } from "./delay-line.ts";
import { Filter } from "./filter.ts";

const MAX_SECONDS = 3;
const FEEDBACK = 0.48;

/** Repeats that bounce from left to right, darker every time. */
export class Echo {
  private lines: [DelayLine, DelayLine];
  private lows: Filter;
  private highs: Filter;
  private frames = 0;
  private maxFrames: number;

  constructor(sampleRate: number) {
    this.maxFrames = MAX_SECONDS * sampleRate;
    this.lines = [new DelayLine(this.maxFrames), new DelayLine(this.maxFrames)];
    this.lows = new Filter(sampleRate, 220);
    this.highs = new Filter(sampleRate, 4200);
  }

  /** Adds the repeats of the input to both sides, and to the reverb a little. */
  render(
    input: Float32Array,
    left: Float32Array,
    right: Float32Array,
    frames: number,
    delay: number,
  ) {
    const [first, second] = this.lines;
    const target = Math.min(this.maxFrames, Math.max(1, delay));
    if (this.frames === 0) this.frames = target;
    for (let i = 0; i < frames; i++) {
      // A new time bends the pitch for a moment, the way tape does.
      this.frames += (target - this.frames) * 0.0004;
      const a = first.read(this.frames);
      const b = second.read(this.frames);
      this.lows.process(input[i] + b * FEEDBACK);
      this.highs.process(this.lows.high);
      first.write(this.highs.low);
      second.write(a);
      left[i] += a;
      right[i] += b * 0.85;
    }
  }
}
