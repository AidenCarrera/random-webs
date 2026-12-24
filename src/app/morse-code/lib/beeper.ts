import type { Tone } from "./morse";

const VOLUME = 0.25;
/** Short ramps, because switching a tone on and off abruptly clicks. */
const RAMP_SECONDS = 0.005;
const START_DELAY_SECONDS = 0.08;

export class Beeper {
  private context: AudioContext | null = null;
  private oscillator: OscillatorNode | null = null;
  private volume: GainNode | null = null;
  private pitch = 600;

  get time() {
    return this.context?.currentTime ?? 0;
  }

  setPitch(pitch: number) {
    this.pitch = pitch;
    this.oscillator?.frequency.setTargetAtTime(pitch, this.time, 0.01);
  }

  /** Browsers only allow sound after a click, tap, or key press. */
  private unlock() {
    if (!this.context) {
      this.context = new AudioContext();
      this.oscillator = this.context.createOscillator();
      this.volume = this.context.createGain();
      this.volume.gain.value = 0;
      this.oscillator.frequency.value = this.pitch;
      this.oscillator.connect(this.volume).connect(this.context.destination);
      this.oscillator.start();
    }
    void this.context.resume();
    return this.volume!.gain;
  }

  press() {
    const gain = this.unlock();
    gain.cancelScheduledValues(this.time);
    gain.setTargetAtTime(VOLUME, this.time, RAMP_SECONDS);
  }

  release() {
    // Also unlocks, since touch screens don't count the press itself.
    const gain = this.unlock();
    gain.cancelScheduledValues(this.time);
    gain.setTargetAtTime(0, this.time, RAMP_SECONDS);
  }

  /** Schedules the tones and returns the time they start. */
  play(tones: Tone[], unitSeconds: number) {
    const gain = this.unlock();
    const startTime = this.time + START_DELAY_SECONDS;
    gain.cancelScheduledValues(this.time);
    gain.setTargetAtTime(0, this.time, RAMP_SECONDS);
    for (const { start, length } of tones) {
      const on = startTime + start * unitSeconds;
      gain.setTargetAtTime(VOLUME, on, RAMP_SECONDS);
      gain.setTargetAtTime(0, on + length * unitSeconds, RAMP_SECONDS);
    }
    return startTime;
  }

  close() {
    void this.context?.close();
    this.context = null;
  }
}
