import type { Beat, Track } from "../lib/beat.ts";
import { Channel, type Bus } from "./channel.ts";
import { Echo } from "./echo.ts";
import { Master } from "./master.ts";
import { Punch, type PunchName } from "./punch.ts";
import { Reverb } from "./reverb.ts";
import { Sequencer, type Target } from "./sequencer.ts";
import { STEPS_PER_BAR, STEPS_PER_BEAT } from "./timing.ts";
import type { Sample } from "./voice.ts";

/** What browsers ask for at a time. */
export const BLOCK_FRAMES = 128;
const PUMP_ATTACK_SECONDS = 0.002;
const REPORT_SECONDS = 0.02;

export type Command =
  /** Only what changed since the last time. */
  | { type: "update"; changes: Partial<Beat> }
  | { type: "load"; id: string; sample: Sample }
  | { type: "play"; target: Target }
  | { type: "launch"; target: Target }
  | { type: "stop" }
  | { type: "press"; trackId: string; pitch: number; velocity: number }
  | { type: "release"; trackId: string; pitch: number }
  | { type: "preview"; id: string }
  | { type: "punch"; name: PunchName; isHeld: boolean }
  | { type: "metronome"; isOn: boolean };

/** What the engine is up to, for everything on screen that moves. */
export type Report = {
  isPlaying: boolean;
  step: number;
  origin: number;
  section: number | null;
  /** How many plays and launches have taken over so far. */
  launches: number;
  /** The loudest moment since the last report, by track. */
  peaks: Record<string, number>;
  masterPeak: number;
};

function createClick(sampleRate: number, hertz: number): Sample {
  const click = Float32Array.from({ length: sampleRate * 0.04 }, (_, i) => {
    const seconds = i / sampleRate;
    return Math.sin(2 * Math.PI * hertz * seconds) * Math.exp(-seconds * 110);
  });
  return { channels: [click], root: 60 };
}

const PLAIN_TRACK: Track = {
  id: "",
  name: "",
  color: "",
  sound: "",
  tune: 0,
  start: 0,
  end: 1,
  attack: 0,
  hold: 1,
  isReversed: false,
  isGated: false,
  isMono: true,
  glide: 0,
  choke: 0,
  chops: [],
  drive: 0,
  tone: 0,
  level: 0.8,
  pan: 0,
  echo: 0,
  reverb: 0,
  pump: 0,
  isMuted: false,
  isSoloed: false,
};

/**
 * The whole studio in one class: sequencer, sampler, mixer, and effects. It
 * knows nothing about the browser. The worklet plays it live, an export runs it
 * as fast as it can, and a test can check every single frame.
 */
export class Engine {
  private sampleRate: number;
  private onReport?: (report: Report) => void;
  private beat: Beat;
  private sequencer: Sequencer;
  private samples = new Map<string, Sample>();
  private channels = new Map<string, Channel>();
  /** For sounds that aren't on a track: previews and the metronome. */
  private side: Channel;
  private clicks: [Sample, Sample];
  private hasMetronome = false;
  private echo: Echo;
  private reverb: Reverb;
  private punch: Punch;
  private master: Master;
  private bus: Bus;
  private pumpAge = Infinity;
  private framesToReport = 0;

  constructor(
    beat: Beat,
    sampleRate: number,
    onReport?: (report: Report) => void,
  ) {
    this.beat = { ...beat };
    this.sampleRate = sampleRate;
    this.onReport = onReport;
    this.sequencer = new Sequencer(
      this.beat,
      sampleRate,
      (trackId, hit, frame) => {
        this.strike(trackId, {
          pitch: hit.note.pitch,
          velocity: hit.velocity,
          frame,
          length: hit.length / this.sequencer.stepsPerFrame,
        });
      },
    );
    this.side = new Channel(PLAIN_TRACK, sampleRate, BLOCK_FRAMES);
    this.clicks = [
      createClick(sampleRate, 1760),
      createClick(sampleRate, 1175),
    ];
    this.echo = new Echo(sampleRate);
    this.reverb = new Reverb(sampleRate);
    this.punch = new Punch(sampleRate);
    this.master = new Master(sampleRate, beat.level);
    this.bus = {
      left: new Float32Array(BLOCK_FRAMES),
      right: new Float32Array(BLOCK_FRAMES),
      echo: new Float32Array(BLOCK_FRAMES),
      reverb: new Float32Array(BLOCK_FRAMES),
      duck: new Float32Array(BLOCK_FRAMES),
    };
    this.setTracks();
  }

  receive(command: Command) {
    const { sequencer } = this;
    switch (command.type) {
      case "update":
        sequencer.update(command.changes);
        if (command.changes.tracks) this.setTracks();
        break;
      case "load":
        this.samples.set(command.id, command.sample);
        break;
      case "play":
        sequencer.play(command.target);
        break;
      case "launch":
        sequencer.launch(command.target);
        break;
      case "stop":
        sequencer.stop();
        for (const channel of this.channels.values()) channel.release();
        break;
      case "press":
        this.strike(command.trackId, {
          pitch: command.pitch,
          velocity: command.velocity,
          frame: 0,
          length: Infinity,
        });
        break;
      case "release":
        this.channels.get(command.trackId)?.release(command.pitch);
        break;
      case "preview": {
        const sample = this.samples.get(command.id);
        if (sample) this.playAside(sample);
        break;
      }
      case "punch":
        if (command.isHeld) {
          const { step, stepsPerFrame } = sequencer;
          this.punch.hold(command.name, step, stepsPerFrame);
        } else {
          this.punch.release(command.name);
        }
        break;
      case "metronome":
        this.hasMetronome = command.isOn;
    }
  }

  /** Fills both sides with the next stretch of sound. */
  render(left: Float32Array, right: Float32Array) {
    for (let start = 0; start < left.length; start += BLOCK_FRAMES) {
      const frames = Math.min(BLOCK_FRAMES, left.length - start);
      this.renderBlock(frames);
      left.set(this.bus.left.subarray(0, frames), start);
      right.set(this.bus.right.subarray(0, frames), start);
      this.report(frames);
    }
  }

  private setTracks() {
    const { tracks } = this.beat;
    const ids = new Set(tracks.map(({ id }) => id));
    for (const id of this.channels.keys()) {
      if (!ids.has(id)) this.channels.delete(id);
    }
    for (const track of tracks) {
      const channel = this.channels.get(track.id);
      if (channel) channel.setTrack(track);
      else {
        this.channels.set(
          track.id,
          new Channel(track, this.sampleRate, BLOCK_FRAMES),
        );
      }
    }
  }

  private strike(trackId: string, strike: Parameters<Channel["strike"]>[1]) {
    const { tracks, pumpFrom } = this.beat;
    const track = tracks.find(({ id }) => id === trackId);
    const sample = track && this.samples.get(track.sound);
    if (!sample) return;
    if (track.choke > 0) {
      for (const other of tracks) {
        if (other !== track && other.choke === track.choke) {
          this.channels.get(other.id)?.choke(strike.frame);
        }
      }
    }
    this.channels.get(trackId)?.strike(sample, strike);
    if (trackId === pumpFrom) this.pumpAge = -strike.frame;
  }

  private playAside(sample: Sample, frame = 0) {
    this.side.strike(sample, {
      pitch: sample.root,
      velocity: 1,
      frame,
      length: Infinity,
    });
  }

  private playMetronome(from: number, to: number) {
    const beat = Math.ceil(from / STEPS_PER_BEAT) * STEPS_PER_BEAT;
    if (beat >= to) return;
    const frame = Math.round((beat - from) / this.sequencer.stepsPerFrame);
    const isDownbeat = beat % STEPS_PER_BAR === 0;
    this.playAside(this.clicks[isDownbeat ? 0 : 1], frame);
  }

  private renderBlock(frames: number) {
    const { beat, bus, sequencer, punch } = this;
    const { step, stepsPerFrame, isPlaying } = sequencer;
    for (const buffer of Object.values(bus)) buffer.fill(0);

    sequencer.advance(frames);
    if (isPlaying && this.hasMetronome) {
      this.playMetronome(step, sequencer.step);
    }

    this.fillDuck(frames);
    const hasSolo = beat.tracks.some(({ isSoloed }) => isSoloed);
    for (const track of beat.tracks) {
      const isAudible = !track.isMuted && (!hasSolo || track.isSoloed);
      this.channels.get(track.id)?.render(bus, frames, isAudible);
    }

    const { echo, reverb } = punch.throws;
    if (echo + reverb > 0.001) {
      const dry = 1 - Math.max(echo, reverb * 0.8);
      for (let i = 0; i < frames; i++) {
        const middle = (bus.left[i] + bus.right[i]) / 2;
        bus.echo[i] += middle * echo * 0.8;
        bus.reverb[i] += middle * reverb * 0.6;
        bus.left[i] *= dry;
        bus.right[i] *= dry;
      }
    }
    const delay = beat.echoSteps / stepsPerFrame;
    this.echo.render(bus.echo, bus.left, bus.right, frames, delay);
    this.reverb.render(bus.reverb, bus.left, bus.right, frames, beat.space);
    punch.render(bus.left, bus.right, frames, step, stepsPerFrame);
    this.side.render(bus, frames, true);
    this.master.render(bus.left, bus.right, frames, beat.level, beat.glue);
  }

  /** Dips on every hit of the pump track, and swells back over one beat. */
  private fillDuck(frames: number) {
    const attack = PUMP_ATTACK_SECONDS * this.sampleRate;
    const beatFrames = STEPS_PER_BEAT / this.sequencer.stepsPerFrame;
    for (let i = 0; i < frames; i++, this.pumpAge++) {
      if (this.pumpAge < 0 || this.pumpAge >= beatFrames) continue;
      const swell = 1 - this.pumpAge / beatFrames;
      this.bus.duck[i] = Math.min(1, this.pumpAge / attack) * swell * swell;
    }
  }

  private report(frames: number) {
    this.framesToReport -= frames;
    if (this.framesToReport > 0 || !this.onReport) return;
    this.framesToReport = REPORT_SECONDS * this.sampleRate;
    const { step, origin, section, launches, isPlaying } = this.sequencer;
    const peaks: Record<string, number> = {};
    for (const [id, channel] of this.channels) {
      peaks[id] = channel.peak;
      channel.peak = 0;
    }
    this.onReport({
      isPlaying,
      step,
      origin,
      section,
      launches,
      peaks,
      masterPeak: this.master.peak,
    });
    this.master.peak = 0;
  }
}
