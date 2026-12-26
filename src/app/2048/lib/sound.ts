const PENTATONIC = [0, 2, 4, 7, 9];
const LOWEST_NOTE = 174.6;
const VOLUME = 0.5;

/** Blocks knocking on the tray, and a mallet note for each merge. */
export class Sound {
  isMuted = false;
  private context?: AudioContext;
  private output?: AudioNode;
  private noise?: AudioBuffer;

  /** Has to be called once a tap or key press allows sound. */
  unlock() {
    if (!this.context) {
      const context = new AudioContext();
      const limiter = new DynamicsCompressorNode(context, { threshold: -14 });
      const volume = new GainNode(context, { gain: VOLUME });
      volume.connect(limiter).connect(context.destination);
      const { sampleRate } = context;
      this.noise = context.createBuffer(1, sampleRate * 0.05, sampleRate);
      const samples = this.noise.getChannelData(0);
      samples.forEach((_, i) => (samples[i] = Math.random() * 2 - 1));
      this.output = volume;
      this.context = context;
    }
    if (this.context.state !== "running") void this.context.resume();
  }

  private get isReady() {
    return !this.isMuted && this.context?.state === "running";
  }

  private ring(
    pitch: number,
    volume: number,
    seconds: number,
    endPitch = pitch,
  ) {
    const context = this.context!;
    const now = context.currentTime;
    const tone = new OscillatorNode(context, { frequency: pitch });
    const gain = new GainNode(context, { gain: 0 });
    tone.frequency.exponentialRampToValueAtTime(endPitch, now + seconds);
    gain.gain.linearRampToValueAtTime(volume, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    tone.connect(gain).connect(this.output!);
    tone.start(now);
    tone.stop(now + seconds);
  }

  /** From 0 to 1, where 1 is the heaviest block there is. */
  knock(weight: number) {
    if (!this.isReady) return;
    const context = this.context!;
    const source = new AudioBufferSourceNode(context, { buffer: this.noise });
    const filter = new BiquadFilterNode(context, {
      type: "bandpass",
      frequency: 1900 - weight * 1000,
      Q: 1.6,
    });
    const gain = new GainNode(context, { gain: 0.25 + weight * 0.4 });
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.045);
    source.connect(filter).connect(gain).connect(this.output!);
    source.start();
    this.ring(190 - weight * 80, 0.18 + weight * 0.6, 0.14, 60);
  }

  /** Each step is higher than the last, and none of them clash. */
  note(step: number, volume: number) {
    if (!this.isReady) return;
    const octave = Math.floor(step / PENTATONIC.length);
    const semitones = PENTATONIC[step % PENTATONIC.length] + octave * 12;
    const pitch = LOWEST_NOTE * 2 ** (semitones / 12);
    this.ring(pitch, volume, 0.9);
    // Wooden bars ring about two octaves up as well, but not for long.
    this.ring(pitch * 3.93, volume * 0.3, 0.16);
  }

  close() {
    void this.context?.close();
  }
}
