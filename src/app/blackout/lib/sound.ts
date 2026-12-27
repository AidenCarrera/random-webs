const HEARING_RANGE = 26;

/** Where a sound comes from: -1 is left and 1 is right. */
export type Source = { pan: number; distance: number };
const HERE: Source = { pan: 0, distance: 0 };

type Tone = {
  from: number;
  to: number;
  seconds: number;
  volume: number;
  source?: Source;
  /** Seconds until it's at its loudest. */
  attack?: number;
};

type Burst = {
  /** The pitch of the noise, as a filter frequency. */
  from: number;
  to?: number;
  sharpness?: number;
  seconds: number;
  volume: number;
  source?: Source;
  attack?: number;
};

const ATTACK = 0.012;

const fadeWithDistance = ({ distance }: Source) =>
  Math.max(0, 1 - distance / HEARING_RANGE) ** 2;

/** Every sound is made from tones and noise, echoing through empty rooms. */
export class Sound {
  private context = new AudioContext();
  private output = new GainNode(this.context, { gain: 0.9 });
  /** Everything but what's right behind you. */
  private world = new GainNode(this.context);
  private echo = new ConvolverNode(this.context);
  private noise: AudioBuffer;
  private hiss = new GainNode(this.context, { gain: 0 });

  constructor() {
    this.noise = this.createNoise(2);
    this.echo.buffer = this.createNoise(2.4, 4);
    const echoLevel = new GainNode(this.context, { gain: 0.35 });
    const limiter = new DynamicsCompressorNode(this.context);
    this.world.connect(this.output);
    this.echo.connect(echoLevel).connect(this.world);
    this.output.connect(limiter).connect(this.context.destination);

    const scanner = this.createNoiseSource(4200, 6);
    scanner.filter.connect(this.hiss).connect(this.world);
    scanner.start();
    // The faint rumble of a big building with nobody in it.
    const air = this.createNoiseSource(90, 0.7);
    air.filter
      .connect(new GainNode(this.context, { gain: 0.05 }))
      .connect(this.world);
    air.start();
  }

  private createNoise(seconds: number, decay = 0) {
    const { sampleRate } = this.context;
    const buffer = new AudioBuffer({
      length: seconds * sampleRate,
      sampleRate,
    });
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      const fade = Math.exp((-decay * i) / sampleRate);
      samples[i] = (Math.random() * 2 - 1) * fade;
    }
    return buffer;
  }

  private createNoiseSource(frequency: number, Q: number) {
    const noise = new AudioBufferSourceNode(this.context, {
      buffer: this.noise,
      loop: true,
    });
    const filter = new BiquadFilterNode(this.context, {
      type: "bandpass",
      frequency,
      Q,
    });
    noise.connect(filter);
    // Starting anywhere in the noise keeps two sounds from being the same.
    const start = (time = 0) => noise.start(time, Math.random());
    return { noise, filter, start };
  }

  /** A volume that rises fast and fades out, heard from the right direction. */
  private createEnvelope(
    seconds: number,
    volume: number,
    source: Source,
    start: number,
    attack = ATTACK,
  ) {
    const level = Math.max(0.0002, volume * fadeWithDistance(source));
    const gain = new GainNode(this.context, { gain: 0 });
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    const pan = new StereoPannerNode(this.context, { pan: source.pan });
    gain.connect(pan).connect(this.world);
    pan.connect(this.echo);
    return gain;
  }

  private playTone({ from, to, seconds, volume, source = HERE, attack }: Tone) {
    const start = this.context.currentTime + 0.01;
    const tone = new OscillatorNode(this.context, { frequency: from });
    tone.frequency.exponentialRampToValueAtTime(to, start + seconds);
    tone.connect(this.createEnvelope(seconds, volume, source, start, attack));
    tone.start(start);
    tone.stop(start + seconds);
  }

  private playBurst(burst: Burst) {
    const { from, to = from, sharpness = 1, seconds, volume } = burst;
    const start = this.context.currentTime + 0.01;
    const {
      noise,
      filter,
      start: play,
    } = this.createNoiseSource(from, sharpness);
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + seconds);
    filter.connect(
      this.createEnvelope(
        seconds,
        volume,
        burst.source ?? HERE,
        start,
        burst.attack,
      ),
    );
    play(start);
    noise.stop(start + seconds);
  }

  setMuted(isMuted: boolean) {
    const { gain } = this.output;
    gain.setTargetAtTime(isMuted ? 0 : 0.9, this.context.currentTime, 0.03);
  }

  setScanning(isScanning: boolean) {
    const volume = isScanning ? 0.05 : 0;
    this.hiss.gain.setTargetAtTime(volume, this.context.currentTime, 0.04);
  }

  pulse() {
    this.playBurst({ from: 7000, to: 900, seconds: 0.7, volume: 0.16 });
    this.playTone({ from: 220, to: 60, seconds: 0.8, volume: 0.2 });
  }

  step() {
    this.playBurst({
      from: 240 + Math.random() * 90,
      seconds: 0.09,
      volume: 0.1,
    });
  }

  /** Slower and much heavier than yours. */
  heavyStep(source: Source) {
    this.playTone({ from: 74, to: 34, seconds: 0.34, volume: 0.6, source });
    this.playBurst({ from: 130, seconds: 0.2, volume: 0.35, source });
  }

  heartbeat(closeness: number) {
    this.playTone({ from: 62, to: 40, seconds: 0.16, volume: 0.5 * closeness });
  }

  beaconCall(source: Source) {
    this.playTone({ from: 990, to: 985, seconds: 0.5, volume: 0.07, source });
  }

  beaconFound() {
    this.playTone({ from: 660, to: 1760, seconds: 0.6, volume: 0.3 });
  }

  exitHum(source: Source) {
    this.playTone({ from: 160, to: 110, seconds: 1.2, volume: 0.4, source });
  }

  /** Your scanner just found it. Quiet, but sudden. */
  sighting(source: Source) {
    // Two notes that are almost the same rub against each other.
    for (const from of [233, 247]) {
      const to = from * 0.94;
      this.playTone({ from, to, seconds: 2.6, volume: 0.22, attack: 0.05 });
    }
    this.playTone({ from: 58, to: 36, seconds: 1.8, volume: 0.6 });
    this.playBurst({
      from: 700,
      to: 300,
      sharpness: 3,
      seconds: 1.4,
      volume: 0.4,
      attack: 0.3,
      source,
    });
  }

  /** The whole building goes silent, except for one breath. */
  death(seconds: number) {
    const { context, world } = this;
    const now = context.currentTime;
    world.gain.setTargetAtTime(0, now, 0.04);
    world.gain.setTargetAtTime(1, now + seconds, 0.6);

    const breath = this.createNoiseSource(420, 1.2);
    const level = new GainNode(context, { gain: 0 });
    level.gain.setValueAtTime(0, now + 0.5);
    level.gain.linearRampToValueAtTime(0.3, now + 1.3);
    level.gain.linearRampToValueAtTime(0, now + 2.2);
    breath.filter.connect(level).connect(this.output);
    breath.start(now + 0.5);
    breath.noise.stop(now + 2.2);
  }

  finish() {
    this.playTone({ from: 440, to: 880, seconds: 1.2, volume: 0.3 });
    this.playTone({ from: 660, to: 1320, seconds: 1.8, volume: 0.2 });
  }

  close() {
    void this.context.close();
  }
}
