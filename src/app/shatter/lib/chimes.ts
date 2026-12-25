const NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const LOWEST_NOTE = 1050;
const MAX_IN_BACKGROUND = 24;
const MIN_GAP_SECONDS = 0.02;

/** A small piece of glass being struck, at `LOWEST_NOTE`. */
function renderClink(context: AudioContext) {
  const { sampleRate } = context;
  const buffer = context.createBuffer(1, sampleRate * 0.9, sampleRate);
  const samples = buffer.getChannelData(0);
  // Glass rings at uneven multiples, and the high ones die first.
  const tones = [
    { pitch: 1, volume: 0.5, decay: 6 },
    { pitch: 2.76, volume: 0.3, decay: 11 },
    { pitch: 5.4, volume: 0.2, decay: 22 },
  ];
  for (let i = 0; i < samples.length; i++) {
    const time = i / sampleRate;
    for (const { pitch, volume, decay } of tones) {
      samples[i] +=
        Math.sin(2 * Math.PI * LOWEST_NOTE * pitch * time) *
        Math.exp(-decay * time) *
        volume;
    }
  }
  return buffer;
}

type ChimeOptions = {
  count: number;
  /** Spreads the sounds out over this long. */
  seconds: number;
  volume: number;
  /** 1 is glassy, and lower sounds more like wood. */
  pitch?: number;
};

/** The sound of many small pieces, tuned so they never clash. */
export class Chimes {
  private context = new AudioContext();
  private output = new DynamicsCompressorNode(this.context, { threshold: -18 });
  private clink = renderClink(this.context);
  private playing = 0;
  private readyAt = 0;

  constructor() {
    this.output.connect(this.context.destination);
  }

  /** Has to be called once a tap or key press allows sound. */
  unlock() {
    void this.context.resume();
  }

  /** For sounds that can come up every frame, and may get left out. */
  playInBackground(options: ChimeOptions) {
    const now = this.context.currentTime;
    if (now < this.readyAt || this.playing > MAX_IN_BACKGROUND) return;
    this.readyAt = now + MIN_GAP_SECONDS;
    this.play(options);
  }

  play({ count, seconds, volume, pitch = 1 }: ChimeOptions) {
    const now = this.context.currentTime;
    for (let i = 0; i < count; i++) {
      const note = NOTES[Math.floor(Math.random() * NOTES.length)];
      const source = new AudioBufferSourceNode(this.context, {
        buffer: this.clink,
        playbackRate: pitch * 2 ** (note / 12),
      });
      const gain = new GainNode(this.context, {
        gain: volume * (0.3 + Math.random() * 0.7),
      });
      const pan = new StereoPannerNode(this.context, {
        pan: Math.random() * 1.6 - 0.8,
      });
      source.connect(gain).connect(pan).connect(this.output);
      // Most pieces break right away and the rest follow.
      source.start(now + Math.random() ** 2 * seconds);
      this.playing++;
      source.onended = () => this.playing--;
    }
  }

  close() {
    void this.context.close();
  }
}
