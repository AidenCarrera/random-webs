import type { Track } from "../lib/beat.ts";
import { Filter } from "./filter.ts";
import { Voice, type Sample, type Strike } from "./voice.ts";

const MAX_VOICES = 12;
/** How far a turned knob gets with every block. */
const GLIDE = 0.2;

/** Where a channel's sound ends up. Echo and reverb are fed in mono. */
export type Bus = {
  left: Float32Array;
  right: Float32Array;
  echo: Float32Array;
  reverb: Float32Array;
  /** How far the pump is down, from 0 to 1. */
  duck: Float32Array;
};

function getCutoff(tone: number) {
  return tone < 0 ? 18000 * (120 / 18000) ** -tone : 20 * (6000 / 20) ** tone;
}

/** Plays one track: its voices, drive, filter, and level. */
export class Channel {
  peak = 0;
  private track: Track;
  private sampleRate: number;
  private voices: Voice[] = [];
  private left: Float32Array;
  private right: Float32Array;
  private filters: [Filter, Filter];
  private tone = 0;
  private drive = 0;
  /** Null while silent, so the first hit starts at full level. */
  private gains: { left: number; right: number } | null = null;

  constructor(track: Track, sampleRate: number, blockSize: number) {
    this.track = track;
    this.sampleRate = sampleRate;
    this.left = new Float32Array(blockSize);
    this.right = new Float32Array(blockSize);
    this.filters = [new Filter(sampleRate), new Filter(sampleRate)];
  }

  setTrack(track: Track) {
    this.track = track;
  }

  strike(sample: Sample, strike: Strike) {
    const { track } = this;
    if (track.isMono) {
      const held = this.voices.findLast((voice) =>
        voice.isHeldAt(strike.frame),
      );
      if (held && held.pitch !== strike.pitch && track.glide > 0) {
        held.slide(track, strike);
        return;
      }
      this.choke(strike.frame);
    }
    this.voices.push(new Voice(sample, track, strike, this.sampleRate));
    if (this.voices.length > MAX_VOICES) this.voices[0].choke(strike.frame);
  }

  choke(frame: number) {
    for (const voice of this.voices) voice.choke(frame);
  }

  release(pitch?: number) {
    for (const voice of this.voices) {
      if (pitch === undefined || voice.pitch === pitch) voice.release(0);
    }
  }

  render(bus: Bus, frames: number, isAudible: boolean) {
    const { left, right, track } = this;
    if (this.voices.length === 0) {
      this.gains = null;
      this.tone = track.tone;
      this.drive = track.drive;
      return;
    }
    left.fill(0);
    right.fill(0);
    for (const voice of this.voices) voice.render(left, right, frames);
    this.voices = this.voices.filter((voice) => !voice.isDone);
    this.shape(frames);

    // Gains move over a whole block, since a jump would crackle.
    const level = isAudible ? track.level : 0;
    const angle = ((track.pan + 1) * Math.PI) / 4;
    const target = {
      left: level * Math.cos(angle) * Math.SQRT2,
      right: level * Math.sin(angle) * Math.SQRT2,
    };
    const gains = this.gains ?? { ...target };
    const leftStep = (target.left - gains.left) / frames;
    const rightStep = (target.right - gains.right) / frames;
    for (let i = 0; i < frames; i++) {
      gains.left += leftStep;
      gains.right += rightStep;
      const dip = 1 - track.pump * bus.duck[i];
      const l = left[i] * gains.left * dip;
      const r = right[i] * gains.right * dip;
      bus.left[i] += l;
      bus.right[i] += r;
      const middle = (l + r) / 2;
      bus.echo[i] += middle * track.echo;
      bus.reverb[i] += middle * track.reverb;
      this.peak = Math.max(this.peak, Math.abs(l), Math.abs(r));
    }
    this.gains = target;
  }

  private shape(frames: number) {
    const { track, left, right, filters } = this;
    this.drive += (track.drive - this.drive) * GLIDE;
    if (this.drive > 0.001) {
      const push = 1 + this.drive ** 2 * 24;
      const makeup = (1 - this.drive * 0.35) / Math.tanh(push);
      // Fades in over the first bit of the knob, or it would start with a jump.
      const wet = Math.min(1, this.drive * 6);
      for (const side of [left, right]) {
        for (let i = 0; i < frames; i++) {
          const driven = Math.tanh(side[i] * push) * makeup;
          side[i] += (driven - side[i]) * wet;
        }
      }
    }
    this.tone += (track.tone - this.tone) * GLIDE;
    if (Math.abs(this.tone) < 0.005) return;
    const cutoff = getCutoff(this.tone);
    const half = this.tone < 0 ? "low" : "high";
    [left, right].forEach((channel, side) => {
      const filter = filters[side];
      filter.setCutoff(cutoff);
      for (let i = 0; i < frames; i++) {
        filter.process(channel[i]);
        channel[i] = filter[half];
      }
    });
  }
}
