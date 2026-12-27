const DAMPING = 1.25;

/** A state variable filter, which stays stable while its cutoff moves. */
export class Filter {
  low = 0;
  high = 0;
  private sampleRate: number;
  private a1 = 1;
  private a2 = 0;
  private a3 = 0;
  private band = 0;
  private hold = 0;

  constructor(sampleRate: number, cutoff = 1000) {
    this.sampleRate = sampleRate;
    this.setCutoff(cutoff);
  }

  setCutoff(hertz: number) {
    const limit = this.sampleRate * 0.45;
    const g = Math.tan((Math.PI * Math.min(hertz, limit)) / this.sampleRate);
    this.a1 = 1 / (1 + g * (g + DAMPING));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
  }

  /** Leaves both halves of the input in `low` and `high`. */
  process(input: number) {
    const rest = input - this.hold;
    const band = this.a1 * this.band + this.a2 * rest;
    this.low = this.hold + this.a2 * this.band + this.a3 * rest;
    this.high = input - DAMPING * band - this.low;
    this.band = 2 * band - this.band;
    this.hold = 2 * this.low - this.hold;
  }
}
