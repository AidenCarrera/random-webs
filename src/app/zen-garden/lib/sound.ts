import { isStone, ITEMS, type ItemKind } from "./items";
import { pickFrom } from "./random";

/** A Japanese scale in Hz, where no two notes clash. */
const NOTES = [
  220, 246.9, 261.6, 329.6, 349.2, 440, 493.9, 523.3, 659.3, 698.5,
];
const CHIMES = [1318.5, 1396.9, 1760, 1975.5, 2093, 2637];
const VOLUME = 0.75;

type Tone = {
  pitch: number;
  /** Where the pitch slides to. */
  toPitch?: number;
  volume: number;
  seconds: number;
  delay?: number;
  type?: OscillatorType;
};

/** Every sound of the garden, made on the spot. */
export class GardenSound {
  private context = new AudioContext();
  private output = new GainNode(this.context, { gain: 0 });
  private wet = new GainNode(this.context, { gain: 0.55 });
  private noise = this.createNoise(1, 5);
  private rakeVolume: GainNode;
  private waterVolume: GainNode;
  private rainVolume: GainNode;
  private cricketVolume: GainNode;
  /** For the next chime, or for going to sleep. */
  private timer = 0;
  private hasWater = false;

  constructor() {
    const { context, output, wet } = this;
    output.connect(context.destination);
    // Noise that dies away sounds like an open courtyard.
    const buffer = this.createNoise(2, 2.6, 3.2);
    wet.connect(new ConvolverNode(context, { buffer })).connect(output);

    this.addWind();
    this.rakeVolume = this.addNoise("bandpass", 1900, 0.8);
    this.waterVolume = this.addNoise("bandpass", 620, 0.7);
    this.rainVolume = this.addNoise("highpass", 2400, 0.3);
    this.cricketVolume = this.addCrickets();
  }

  async start() {
    window.clearTimeout(this.timer);
    await this.context.resume();
    this.fade(this.output, VOLUME, 0.6);
    this.scheduleChimes();
  }

  stop() {
    window.clearTimeout(this.timer);
    this.fade(this.output, 0, 0.15);
    this.timer = window.setTimeout(() => this.context.suspend(), 900);
  }

  close() {
    window.clearTimeout(this.timer);
    void this.context.close();
  }

  setScene(scene: { hasWater: boolean; isRaining: boolean; isNight: boolean }) {
    this.hasWater = scene.hasWater;
    this.fade(this.waterVolume, scene.hasWater ? 0.028 : 0, 1.5);
    this.fade(this.rainVolume, scene.isRaining ? 0.05 : 0, 1.5);
    this.fade(
      this.cricketVolume,
      scene.isNight && !scene.isRaining ? 0.011 : 0,
      1.5,
    );
  }

  /** Goes quiet again unless it keeps being called. */
  rake(speed = 9) {
    const { currentTime } = this.context;
    const { gain } = this.rakeVolume;
    gain.cancelScheduledValues(currentTime);
    gain.setTargetAtTime(Math.min(speed * 0.012, 0.16), currentTime, 0.04);
    gain.setTargetAtTime(0, currentTime + 0.09, 0.09);
  }

  pour() {
    const pitch = 380 + Math.random() * 700;
    this.play({ pitch, toPitch: pitch * 1.9, volume: 0.05, seconds: 0.09 });
  }

  /** Higher to the right, so a row of plants plays a scale. */
  place(kind: ItemKind, x: number) {
    if (isStone(kind)) {
      this.play({
        pitch: 130,
        toPitch: 58,
        volume: 0.42,
        seconds: 0.24,
        delay: 0.32,
      });
      return;
    }
    if (ITEMS[kind].floats) this.pour();
    this.pluck(this.getNote(x));
  }

  touch(kind: ItemKind, x: number) {
    if (kind === "bell") return this.ringBell();
    if (kind === "fountain") return this.knock();
    this.pluck(this.getNote(x) * 2, 0.1);
  }

  dig() {
    this.play({ pitch: 240, toPitch: 110, volume: 0.12, seconds: 0.16 });
    this.rake();
  }

  knock() {
    this.play({
      pitch: 690,
      toPitch: 470,
      volume: 0.2,
      seconds: 0.07,
      type: "triangle",
    });
    this.play({ pitch: 1450, volume: 0.05, seconds: 0.03 });
  }

  private ringBell() {
    for (const [ratio, volume, seconds] of [
      [1, 0.24, 7],
      [2.02, 0.12, 5],
      [2.98, 0.07, 3],
      [4.17, 0.04, 1.6],
    ]) {
      this.play({ pitch: 147 * ratio, volume, seconds });
    }
  }

  private pluck(pitch: number, volume = 0.16) {
    this.play({ pitch, volume, seconds: 1.7, type: "triangle" });
    this.play({ pitch: pitch * 2, volume: volume * 0.35, seconds: 0.8 });
    this.play({ pitch: pitch * 5.1, volume: volume * 0.12, seconds: 0.07 });
  }

  private getNote(x: number) {
    const index = Math.round((x / 14 + 0.5) * (NOTES.length - 1));
    return NOTES[Math.min(Math.max(index, 0), NOTES.length - 1)];
  }

  private scheduleChimes() {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(
      () => {
        const count = 1 + Math.floor(Math.random() * 3);
        for (let chime = 0; chime < count; chime += 1) {
          const pitch = pickFrom(CHIMES, Math.random);
          const delay = chime * (0.18 + Math.random() * 0.25);
          this.play({ pitch, volume: 0.022, seconds: 3.2, delay });
          this.play({
            pitch: pitch * 2.76,
            volume: 0.007,
            seconds: 0.9,
            delay,
          });
        }
        if (this.hasWater) this.pour();
        this.scheduleChimes();
      },
      3500 + Math.random() * 8000,
    );
  }

  private play({
    pitch,
    toPitch,
    volume,
    seconds,
    delay = 0,
    type = "sine",
  }: Tone) {
    if (this.context.state !== "running") return;
    const start = this.context.currentTime + delay;
    const end = start + seconds;
    const tone = new OscillatorNode(this.context, { type, frequency: pitch });
    tone.frequency.setValueAtTime(pitch, start);
    if (toPitch) tone.frequency.exponentialRampToValueAtTime(toPitch, end);
    const gain = new GainNode(this.context, { gain: 0 });
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    tone.connect(gain);
    gain.connect(this.output);
    gain.connect(this.wet);
    tone.start(start);
    tone.stop(end);
  }

  private fade({ gain }: GainNode, value: number, seconds: number) {
    gain.cancelScheduledValues(this.context.currentTime);
    gain.setTargetAtTime(value, this.context.currentTime, seconds);
  }

  /** With a decay it dies away, faster the higher it is. */
  private createNoise(channels: number, seconds: number, decay = 0) {
    const { sampleRate } = this.context;
    const length = sampleRate * seconds;
    const buffer = this.context.createBuffer(channels, length, sampleRate);
    for (let channel = 0; channel < channels; channel += 1) {
      const samples = buffer.getChannelData(channel);
      for (let index = 0; index < samples.length; index += 1) {
        const volume = (1 - index / samples.length) ** decay;
        samples[index] = (Math.random() * 2 - 1) * volume;
      }
    }
    return buffer;
  }

  private addNoise(type: BiquadFilterType, frequency: number, Q: number) {
    const { context, noise } = this;
    const source = new AudioBufferSourceNode(context, {
      buffer: noise,
      loop: true,
    });
    const volume = new GainNode(context, { gain: 0 });
    source
      .connect(new BiquadFilterNode(context, { type, frequency, Q }))
      .connect(volume)
      .connect(this.output);
    source.start();
    return volume;
  }

  /** Swells and fades, never quite in the same way. */
  private addWind() {
    const wind = this.addNoise("lowpass", 260, 1);
    wind.gain.value = 0.11;
    for (const [frequency, gain] of [
      [0.07, 0.055],
      [0.031, 0.035],
    ]) {
      const swell = new OscillatorNode(this.context, { frequency });
      swell.connect(new GainNode(this.context, { gain })).connect(wind.gain);
      swell.start();
    }
  }

  /** Two high voices, each with fast chirps and slow pauses. */
  private addCrickets() {
    const { context } = this;
    const volume = new GainNode(context, { gain: 0 });
    volume.connect(this.output);
    for (const [frequency, ...beats] of [
      [4250, 17, 0.62],
      [4780, 21, 0.43],
    ]) {
      const voice = new OscillatorNode(context, { frequency });
      let last: AudioNode = voice;
      for (const beat of beats) {
        const gate = new GainNode(context, { gain: 0 });
        const pulse = new OscillatorNode(context, {
          type: "square",
          frequency: beat,
        });
        pulse
          .connect(new BiquadFilterNode(context, { frequency: 40 }))
          .connect(gate.gain);
        pulse.start();
        last = last.connect(gate);
      }
      last.connect(volume);
      voice.start();
    }
    return volume;
  }
}
