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
};

/** Recordings in public/blackout, and how many versions there are of each. */
const CLIPS = {
  step: 5,
  run: 5,
  heavy: 4,
  heartbeat: 1,
  "beacon-found": 1,
  "exit-open": 1,
  "exit-call": 1,
  finish: 1,
  sighting: 2,
  death: 1,
  "power-down": 1,
  air: 1,
  drone: 1,
  // Now and then, from somewhere in the building.
  cave: 9,
  // When you walk into them.
  piano: 1,
  harp: 3,
  debris: 1,
};
export type Clip = keyof typeof CLIPS;

/** Loops repeat between these, which skips the silence MP3s start with. */
const LOOP = { start: 0.5, end: 32.5 };

const fadeWithDistance = ({ distance }: Source) =>
  Math.max(0, 1 - distance / HEARING_RANGE) ** 2;

/** Recordings of a dark museum. The scanner and the beacons are tones and noise. */
export class Sound {
  private context = new AudioContext();
  /** Everything on its way out, at the volume that was picked. */
  private output = new GainNode(this.context);
  /** Everything but the end of the visit. */
  private world = new GainNode(this.context, { gain: 0.9 });
  private echo = new ConvolverNode(this.context);
  private noise = this.createNoise(2);
  private hiss = new GainNode(this.context, { gain: 0 });
  /** Gets louder as things get worse. */
  private dread = new GainNode(this.context, { gain: 0 });
  private isPaused = false;
  private clips = new Map<Clip, AudioBuffer[]>();
  private last = new Map<Clip, AudioBuffer>();

  constructor() {
    this.echo.buffer = this.createNoise(2.4, 4);
    const echoLevel = new GainNode(this.context, { gain: 0.35 });
    const limiter = new DynamicsCompressorNode(this.context);
    this.echo.connect(echoLevel).connect(this.world);
    this.world.connect(limiter).connect(this.output);
    this.output.connect(this.context.destination);

    const scanner = this.createNoiseSource(4200, 6);
    scanner.filter.connect(this.hiss).connect(this.world);
    scanner.start();
    // A faint rumble under the recorded air.
    const rumble = this.createNoiseSource(90, 0.7);
    rumble.filter
      .connect(new GainNode(this.context, { gain: 0.02 }))
      .connect(this.world);
    rumble.start();
    this.dread.connect(this.world);
    void this.load();
  }

  private async load() {
    const loading = Object.entries(CLIPS).map(async ([name, count]) => {
      const files = Array.from({ length: count }, (_, index) =>
        count === 1 ? name : `${name}-${index + 1}`,
      );
      const buffers = await Promise.all(
        files.map(async (file) => {
          const response = await fetch(`/blackout/${file}.mp3`);
          if (!response.ok) throw new Error(`${file}: ${response.status}`);
          return this.context.decodeAudioData(await response.arrayBuffer());
        }),
      );
      this.clips.set(name as Clip, buffers);
      if (name === "air") this.loop("air", this.world, 0.045);
      if (name === "drone") this.loop("drone", this.dread);
      if (name === "power-down") this.play("power-down", { volume: 0.6 });
    });
    for (const result of await Promise.allSettled(loading)) {
      if (result.status === "rejected" && this.context.state !== "closed") {
        console.error("Failed to load a sound:", result.reason);
      }
    }
  }

  private loop(clip: Clip, target: AudioNode, volume = 1) {
    const [buffer] = this.clips.get(clip)!;
    const source = new AudioBufferSourceNode(this.context, {
      buffer,
      loop: true,
      loopStart: LOOP.start,
      loopEnd: LOOP.end,
    });
    const level = new GainNode(this.context, { gain: 0 });
    level.gain.setTargetAtTime(volume, this.context.currentTime, 1.5);
    source.connect(level).connect(target);
    source.start(0, LOOP.start);
  }

  /** Plays one of a clip's versions, quieter and duller from far away. */
  play(clip: Clip, { volume = 1, source = HERE, isLoose = false } = {}) {
    const buffers = this.clips.get(clip);
    const level = volume * fadeWithDistance(source);
    if (!buffers || level < 0.001) return;

    const { context } = this;
    // Never the same version twice in a row.
    const others = buffers.filter((buffer) => buffer !== this.last.get(clip));
    const buffer =
      others[Math.floor(Math.random() * others.length)] ?? buffers[0];
    this.last.set(clip, buffer);
    const recording = new AudioBufferSourceNode(context, {
      buffer,
      // No two footsteps are the same.
      playbackRate: isLoose ? 0.92 + Math.random() * 0.16 : 1,
    });
    const walls = new BiquadFilterNode(context, {
      type: "lowpass",
      frequency: 18_000 * Math.exp(-source.distance / 8),
    });
    const gain = new GainNode(context, { gain: level });
    const pan = new StereoPannerNode(context, { pan: source.pan });
    recording.connect(walls).connect(gain).connect(pan).connect(this.world);
    pan.connect(this.echo);
    recording.start();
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

  /** From 0 to 1. */
  setVolume(volume: number) {
    const { gain } = this.output;
    // Squared, because that's closer to how loud it seems.
    gain.setTargetAtTime(volume ** 2, this.context.currentTime, 0.03);
  }

  /** Stops every sound right where it is. */
  setPaused(isPaused: boolean) {
    if (this.isPaused === isPaused) return;
    this.isPaused = isPaused;
    void (isPaused ? this.context.suspend() : this.context.resume());
  }

  /** Brings the building back after the end of a visit. */
  begin() {
    this.world.gain.setTargetAtTime(0.9, this.context.currentTime, 0.5);
  }

  setScanning(isScanning: boolean) {
    const volume = isScanning ? 0.05 : 0;
    this.hiss.gain.setTargetAtTime(volume, this.context.currentTime, 0.04);
  }

  /** From 0 to 1. */
  setDread(level: number) {
    const { gain } = this.dread;
    gain.setTargetAtTime(0.015 + 0.09 * level, this.context.currentTime, 0.8);
  }

  /** A volume that rises fast and fades out, heard from the right direction. */
  private createEnvelope(
    seconds: number,
    volume: number,
    source: Source,
    start: number,
  ) {
    const level = Math.max(0.0002, volume * fadeWithDistance(source));
    const gain = new GainNode(this.context, { gain: 0 });
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    const pan = new StereoPannerNode(this.context, { pan: source.pan });
    gain.connect(pan).connect(this.world);
    pan.connect(this.echo);
    return gain;
  }

  private playTone({ from, to, seconds, volume, source = HERE }: Tone) {
    const start = this.context.currentTime + 0.01;
    const tone = new OscillatorNode(this.context, { frequency: from });
    tone.frequency.exponentialRampToValueAtTime(to, start + seconds);
    tone.connect(this.createEnvelope(seconds, volume, source, start));
    tone.start(start);
    tone.stop(start + seconds);
  }

  pulse() {
    const start = this.context.currentTime + 0.01;
    const { noise, filter, start: play } = this.createNoiseSource(7000, 1);
    filter.frequency.setValueAtTime(7000, start);
    filter.frequency.exponentialRampToValueAtTime(900, start + 0.7);
    filter.connect(this.createEnvelope(0.7, 0.16, HERE, start));
    play(start);
    noise.stop(start + 0.7);
    this.playTone({ from: 220, to: 60, seconds: 0.8, volume: 0.2 });
  }

  beaconCall(source: Source) {
    this.playTone({ from: 990, to: 985, seconds: 0.5, volume: 0.07, source });
  }

  /** The beacon answers, and then its power comes on. */
  beaconFound() {
    this.playTone({ from: 660, to: 1760, seconds: 0.6, volume: 0.3 });
    this.play("beacon-found", { volume: 0.6 });
  }

  /** The whole building goes silent, except for how the visit ends. */
  end(clip: "death" | "finish") {
    const { context, world } = this;
    const fade = clip === "death" ? 0.01 : 0.15;
    world.gain.setTargetAtTime(0, context.currentTime, fade);

    const buffer = this.clips.get(clip)?.[0];
    if (!buffer) return;
    // Past the limiter, which would take the shock out of dying.
    const recording = new AudioBufferSourceNode(context, { buffer });
    const gain = clip === "death" ? 1 : 0.3;
    const level = new GainNode(context, { gain });
    recording.connect(level).connect(this.output);
    recording.start();
  }

  close() {
    void this.context.close();
  }
}
