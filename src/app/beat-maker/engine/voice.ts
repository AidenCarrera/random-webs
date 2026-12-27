import type { Track } from "../lib/beat.ts";

export type Sample = {
  /** One or two channels, at the engine's sample rate. */
  channels: Float32Array[];
  /** The MIDI note it was recorded at. */
  root: number;
  /** Goes around until the note ends. */
  isLoop?: boolean;
};

export type Strike = {
  pitch: number;
  velocity: number;
  /** Frames into the block. */
  frame: number;
  /** Frames until the note ends. */
  length: number;
};

/** Pitch 60 is the first chop. */
export const FIRST_CHOP = 60;

const EDGE_FRAMES = 48;
const CHOKE_SECONDS = 0.004;
const RELEASE_SECONDS = 0.06;

/** Cubic interpolation, which keeps the highs when a sound is retuned. */
function readAt(data: Float32Array, position: number) {
  const index = Math.floor(position);
  const x = position - index;
  const a = data[index - 1] ?? 0;
  const b = data[index] ?? 0;
  if (x === 0) return b;
  const c = data[index + 1] ?? 0;
  const d = data[index + 2] ?? 0;
  const slope = (c - a) / 2;
  const bend = a - 2.5 * b + 2 * c - d / 2;
  const twist = (d - a) / 2 + 1.5 * (b - c);
  return ((twist * x + bend) * x + slope) * x + b;
}

/** The part of the sound a pitch plays, from 0 to 1. */
export function getRegion(track: Track, pitch: number) {
  const { chops, start, end } = track;
  if (chops.length === 0) return { start, end };
  const index = Math.max(0, pitch - FIRST_CHOP) % chops.length;
  return {
    start: Math.min(end, chops[index]),
    end: Math.min(end, chops[index + 1] ?? 1),
  };
}

/** One sound playing once. */
export class Voice {
  readonly pitch: number;
  isDone = false;
  private sample: Sample;
  private sampleRate: number;
  private from: number;
  private to: number;
  private position: number;
  private speed: number;
  private bend = 1;
  private bendFrames = 0;
  private gain: number;
  private wait: number;
  private age = 0;
  private attack: number;
  private fade: number;
  private gate: number;
  private stopAt = Infinity;
  private stopFrames = 1;

  constructor(
    sample: Sample,
    track: Track,
    strike: Strike,
    sampleRate: number,
  ) {
    const frames = sample.channels[0].length;
    const region = getRegion(track, strike.pitch);
    this.sample = sample;
    this.sampleRate = sampleRate;
    this.pitch = strike.pitch;
    this.from = Math.floor(region.start * frames);
    this.to = Math.floor(region.end * frames);
    // Trimmed away completely, so there is nothing to play.
    this.isDone = this.to <= this.from;
    this.speed = this.getSpeed(track, strike.pitch);
    this.position = track.isReversed ? this.to - 1 : this.from;
    this.gain = strike.velocity ** 1.6;
    this.wait = strike.frame;
    // A cut in the middle of a wave would click.
    const minAttack = region.start > 0 || track.isReversed ? EDGE_FRAMES : 0;
    this.attack = Math.max(minAttack, track.attack * sampleRate);
    const length = (this.to - this.from) / Math.abs(this.speed);
    this.fade = track.hold < 1 ? track.hold * length : Infinity;
    this.gate = strike.length;
    if (track.isGated) this.release(strike.length);
  }

  /** True while the note itself lasts, even if the sound rings on. */
  isHeldAt(frame: number) {
    return this.age - this.wait + frame < this.gate - EDGE_FRAMES;
  }

  /** Moves on to another note without starting over. */
  slide(track: Track, strike: Strike) {
    // The direction stays, even if the track was just reversed.
    const change = Math.abs(this.getSpeed(track, strike.pitch) / this.speed);
    this.bendFrames = Math.max(1, Math.round(track.glide * this.sampleRate));
    this.bend = change ** (1 / this.bendFrames);
    this.gate = this.age + strike.frame + strike.length;
    this.stopAt = Infinity;
    if (track.isGated) this.release(strike.frame + strike.length);
  }

  /** Lets go after some frames. */
  release(frames: number) {
    this.stop(frames, RELEASE_SECONDS);
  }

  choke(frames: number) {
    this.stop(frames, CHOKE_SECONDS);
  }

  /** Adds itself to the block. */
  render(left: Float32Array, right: Float32Array, frames: number) {
    if (this.isDone) return;
    const [first, second = first] = this.sample.channels;
    for (let i = Math.min(this.wait, frames); i < frames; i++) {
      const remaining =
        this.speed > 0 ? this.to - this.position : this.position - this.from;
      const gain = this.getGain(remaining);
      const isOver = remaining <= 0 && !this.sample.isLoop;
      if (isOver || (gain <= 0 && this.age > 0)) {
        this.isDone = true;
        return;
      }
      left[i] += readAt(first, this.position) * gain;
      right[i] += readAt(second, this.position) * gain;
      this.position += this.speed;
      if (this.sample.isLoop) this.wrap();
      this.age++;
      if (this.bendFrames > 0) {
        this.speed *= this.bend;
        this.bendFrames--;
      }
    }
    this.wait = Math.max(0, this.wait - frames);
  }

  /** Goes around to the other end, in either direction. */
  private wrap() {
    const length = this.to - this.from;
    if (this.position >= this.to) this.position -= length;
    else if (this.position < this.from) this.position += length;
  }

  private stop(frames: number, seconds: number) {
    const stopAt = this.age + Math.max(0, frames - this.wait);
    if (stopAt > this.stopAt) return;
    this.stopAt = stopAt;
    this.stopFrames = seconds * this.sampleRate;
  }

  private getSpeed(track: Track, pitch: number) {
    const semitones =
      track.chops.length > 0
        ? track.tune
        : pitch - this.sample.root + track.tune;
    return 2 ** (semitones / 12) * (track.isReversed ? -1 : 1);
  }

  private getGain(remaining: number) {
    const { age } = this;
    let { gain } = this;
    if (!this.sample.isLoop) gain *= Math.min(1, remaining / EDGE_FRAMES);
    if (age < this.attack) gain *= age / this.attack;
    if (this.fade !== Infinity) gain *= Math.max(0, 1 - age / this.fade) ** 2;
    if (age > this.stopAt) {
      gain *= Math.max(0, 1 - (age - this.stopAt) / this.stopFrames);
    }
    return gain;
  }
}
