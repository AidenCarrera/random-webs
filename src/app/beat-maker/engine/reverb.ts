import { DelayLine } from "./delay-line.ts";
import { Filter } from "./filter.ts";

/** The lengths below were tuned at this rate. */
const PLATE_RATE = 29761;
const LONGEST = 5000;

/**
 * Jon Dattorro's plate reverb, from "Effect Design, Part 1" (1997). The input
 * is smeared out, and then runs around a loop of two halves that never repeats.
 */
export class Reverb {
  private smear: DelayLine[];
  private tank: DelayLine[];
  private scale: number;
  private lows: Filter;
  private damped = [0, 0];
  private phase = 0;
  private sampleRate: number;

  constructor(sampleRate: number) {
    this.sampleRate = sampleRate;
    this.scale = sampleRate / PLATE_RATE;
    const createLine = () => new DelayLine(LONGEST * this.scale);
    this.smear = Array.from({ length: 5 }, createLine);
    this.tank = Array.from({ length: 8 }, createLine);
    this.lows = new Filter(sampleRate, 180);
  }

  render(
    input: Float32Array,
    left: Float32Array,
    right: Float32Array,
    frames: number,
    space: number,
  ) {
    const { scale, damped } = this;
    const [wait, in1, in2, in3, in4] = this.smear;
    const [a1, a2, a3, a4, b1, b2, b3, b4] = this.tank;
    const decay = 0.35 + space * 0.55;
    const damping = 0.45 - space * 0.25;

    for (let i = 0; i < frames; i++) {
      this.lows.process(input[i]);
      wait.write(this.lows.high);
      let dry = wait.read(this.sampleRate * 0.012);
      dry = in1.allPass(dry, 142 * scale, 0.75);
      dry = in2.allPass(dry, 107 * scale, 0.75);
      dry = in3.allPass(dry, 379 * scale, 0.625);
      dry = in4.allPass(dry, 277 * scale, 0.625);

      this.phase += (2 * Math.PI) / this.sampleRate;
      const drift = Math.sin(this.phase) * 10;
      const fromB = b4.read(3163 * scale);
      const fromA = a4.read(3720 * scale);

      let half = a1.allPass(dry + decay * fromB, (672 + drift) * scale, -0.7);
      a2.write(half);
      damped[0] += (a2.read(4453 * scale) - damped[0]) * (1 - damping);
      half = a3.allPass(damped[0] * decay, 1800 * scale, 0.5);
      a4.write(half);

      half = b1.allPass(dry + decay * fromA, (908 - drift) * scale, -0.7);
      b2.write(half);
      damped[1] += (b2.read(4217 * scale) - damped[1]) * (1 - damping);
      half = b3.allPass(damped[1] * decay, 2656 * scale, 0.5);
      b4.write(half);

      left[i] +=
        0.6 *
        (b2.read(266 * scale) +
          b2.read(2974 * scale) -
          b3.read(1913 * scale) +
          b4.read(1996 * scale) -
          a2.read(1990 * scale) -
          a3.read(187 * scale) -
          a4.read(1066 * scale));
      right[i] +=
        0.6 *
        (a2.read(353 * scale) +
          a2.read(3627 * scale) -
          a3.read(1228 * scale) +
          a4.read(2673 * scale) -
          b2.read(2111 * scale) -
          b3.read(335 * scale) -
          b4.read(121 * scale));
    }
  }
}
