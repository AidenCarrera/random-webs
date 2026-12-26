const REVERB_SECONDS = 5;
const MUSIC_VOLUME = 0.2;
const EFFECTS_VOLUME = 0.55;

/** The soundtrack, and the sounds that comets make. */
export class Music {
  private context = new AudioContext();
  private track = new Audio("/solar-system/space-ambient.mp3");
  private output = new GainNode(this.context, { gain: EFFECTS_VOLUME });
  private reverb = new ConvolverNode(this.context, {
    buffer: createEcho(this.context),
  });

  constructor() {
    const { context, track } = this;
    const limiter = new DynamicsCompressorNode(context, {
      threshold: -14,
      ratio: 8,
    });
    this.reverb.connect(this.output);
    this.output.connect(limiter).connect(context.destination);

    track.loop = true;
    // iPhones ignore the volume of an audio element, but not a gain node.
    new MediaElementAudioSourceNode(context, { mediaElement: track })
      .connect(new GainNode(context, { gain: MUSIC_VOLUME }))
      .connect(context.destination);
  }

  /** Has to be called right after a tap or key press the first time. */
  play() {
    void this.context.resume();
    // Blocked or interrupted, so the next tap tries again.
    this.track.play().catch(() => {});
  }

  pause() {
    this.track.pause();
    void this.context.suspend();
  }

  playThrow() {
    this.playNoise(0.5, [500, 2600], 0.05);
  }

  playCrash(pan: number) {
    const { context } = this;
    // Sounds made while paused would all go off at once later.
    if (context.state !== "running") return;
    const now = context.currentTime;
    this.playNoise(1.4, [900, 60], 0.5);
    const thump = new OscillatorNode(context, { frequency: 110 });
    const gain = new GainNode(context, { gain: 0.55 });
    const output = new StereoPannerNode(context, { pan });
    thump.frequency.exponentialRampToValueAtTime(30, now + 0.7);
    gain.gain.setTargetAtTime(0, now + 0.05, 0.28);
    thump.connect(gain).connect(output).connect(this.output);
    output.connect(this.reverb);
    thump.start(now);
    thump.stop(now + 2);
  }

  private playNoise(
    seconds: number,
    [from, to]: [number, number],
    volume: number,
  ) {
    const { context } = this;
    if (context.state !== "running") return;
    const now = context.currentTime;
    const source = new AudioBufferSourceNode(context, {
      buffer: this.reverb.buffer,
    });
    const filter = new BiquadFilterNode(context, { frequency: from, Q: 0.8 });
    const gain = new GainNode(context, { gain: 0 });
    filter.frequency.exponentialRampToValueAtTime(to, now + seconds);
    gain.gain.linearRampToValueAtTime(volume, now + 0.03);
    gain.gain.setTargetAtTime(0, now + 0.05, seconds / 4);
    source.connect(filter).connect(gain).connect(this.output);
    source.start(now, 0, seconds * 1.5);
  }

  close() {
    this.track.pause();
    void this.context.close();
  }
}

/** Noise that dies away, which is what an echo in a huge room sounds like. */
function createEcho(context: AudioContext) {
  const { sampleRate } = context;
  const length = sampleRate * REVERB_SECONDS;
  const buffer = context.createBuffer(2, length, sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      const age = i / length;
      // Gets duller as it fades.
      smooth += (Math.random() * 2 - 1 - smooth) * (0.55 - 0.42 * age);
      samples[i] = smooth * (1 - age) ** 3.2;
    }
  }
  return buffer;
}
