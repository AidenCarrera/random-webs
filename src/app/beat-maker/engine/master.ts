const ATTACK_SECONDS = 0.008;
const RELEASE_SECONDS = 0.14;
/** Peaks above the knee get rounded off, and never go past the ceiling. */
const KNEE = 0.68;
const CEILING = 0.94;

function roundOff(value: number) {
  const size = Math.abs(value);
  if (size <= KNEE) return value;
  const room = CEILING - KNEE;
  return Math.sign(value) * (KNEE + room * Math.tanh((size - KNEE) / room));
}

/** Holds the whole mix together, and keeps it from clipping. */
export class Master {
  peak = 0;
  private level = 0;
  private gain: number;
  private attack: number;
  private release: number;

  constructor(sampleRate: number, volume: number) {
    this.gain = volume;
    this.attack = 1 - Math.exp(-1 / (ATTACK_SECONDS * sampleRate));
    this.release = 1 - Math.exp(-1 / (RELEASE_SECONDS * sampleRate));
  }

  render(
    left: Float32Array,
    right: Float32Array,
    frames: number,
    volume: number,
    glue: number,
  ) {
    const threshold = 0.6 - glue * 0.45;
    const makeup = 1 + glue * 0.9;
    for (let i = 0; i < frames; i++) {
      const size = Math.max(Math.abs(left[i]), Math.abs(right[i]));
      const speed = size > this.level ? this.attack : this.release;
      this.level += (size - this.level) * speed;
      this.gain += (volume - this.gain) * 0.002;
      const over = this.level / threshold;
      const squeeze = glue > 0 && over > 1 ? over ** -0.7 * makeup : makeup;
      left[i] = roundOff(left[i] * squeeze * this.gain);
      right[i] = roundOff(right[i] * squeeze * this.gain);
      this.peak = Math.max(this.peak, Math.abs(left[i]), Math.abs(right[i]));
    }
  }
}
