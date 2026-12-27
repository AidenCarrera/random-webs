/** A loop of tape. Reads look back from the last thing written. */
export class DelayLine {
  private data: Float32Array;
  private mask: number;
  private index = 0;

  constructor(frames: number) {
    const size = 2 ** Math.ceil(Math.log2(frames + 4));
    this.data = new Float32Array(size);
    this.mask = size - 1;
  }

  write(value: number) {
    this.index = (this.index + 1) & this.mask;
    this.data[this.index] = value;
  }

  read(frames: number) {
    const whole = Math.floor(frames);
    const part = frames - whole;
    const a = this.data[(this.index - whole) & this.mask];
    if (part === 0) return a;
    const b = this.data[(this.index - whole - 1) & this.mask];
    return a + (b - a) * part;
  }

  /** Smears a sound out in time without changing its color. */
  allPass(input: number, frames: number, gain: number) {
    const delayed = this.read(frames - 1);
    const value = input - gain * delayed;
    this.write(value);
    return delayed + gain * value;
  }
}
