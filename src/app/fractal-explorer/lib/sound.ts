import type { Filter, PingPongDelay, PolySynth, Reverb, Synth } from "tone";

import type { PaletteName } from "./palettes";

type Tone = typeof import("tone");

const MAJOR = [0, 2, 4, 7, 9];
const MINOR = [0, 3, 5, 7, 10];
const MIN_GAP_MS = 90;

type Voice = {
  oscillator: "sine" | "sawtooth" | "triangle";
  volume: number;
  /** Seconds that the room rings for. */
  decay: number;
  echo: number;
  /** The lowest note, as a MIDI number. */
  root: number;
  scale: number[];
  octaves: number;
  /** Notes for the inside of the set, counted from an octave below the root. */
  drones: number[];
};

const VOICES: Record<PaletteName, Voice> = {
  Neon: {
    oscillator: "sine",
    volume: -6,
    decay: 2,
    echo: 0.45,
    root: 48,
    scale: MAJOR,
    octaves: 4,
    drones: [0, 7, 12, 5],
  },
  Solar: {
    oscillator: "sawtooth",
    volume: -13,
    decay: 3,
    echo: 0.35,
    root: 55,
    scale: MAJOR,
    octaves: 3,
    drones: [0, 7, 12, -7],
  },
  Forest: {
    oscillator: "sine",
    volume: -6,
    decay: 4,
    echo: 0.3,
    root: 57,
    scale: MINOR,
    octaves: 3,
    drones: [0, 7, 12, -7],
  },
  Ocean: {
    oscillator: "sine",
    volume: -6,
    decay: 10,
    echo: 0.4,
    root: 54,
    scale: MINOR,
    octaves: 3,
    drones: [0, 7, 12, 5],
  },
  Spectrum: {
    oscillator: "triangle",
    volume: -8,
    decay: 3.5,
    echo: 0.5,
    root: 50,
    scale: MAJOR,
    octaves: 3,
    drones: [0, 7, 12, 5],
  },
  Monochrome: {
    oscillator: "sine",
    volume: -6,
    decay: 1.2,
    echo: 0.15,
    root: 50,
    scale: MINOR,
    octaves: 3,
    drones: [0, 7, 12, 3],
  },
};

/** Every note a palette can play, from low to high. */
export function getNotes(palette: PaletteName) {
  const { root, scale, octaves } = VOICES[palette];
  const notes = Array.from({ length: octaves }, (_, octave) =>
    scale.map((step) => root + octave * 12 + step),
  ).flat();
  // Three octaves end on the root, and four leave it out.
  return octaves === 3 ? [...notes, root + 36] : notes;
}

/** Plays higher notes the closer a spot is to the edge of the set. */
export class Sound {
  private synth: PolySynth<Synth>;
  private filter: Filter;
  private delay: PingPongDelay;
  private reverb: Reverb;
  private palette: PaletteName = "Neon";
  private lastTime = 0;

  static async load() {
    return new Sound(await import("tone"));
  }

  private constructor(private tone: Tone) {
    this.filter = new tone.Filter({ frequency: 800, type: "lowpass", Q: 1 });
    this.reverb = new tone.Reverb({
      decay: 3.5,
      preDelay: 0.01,
      wet: 0.35,
    }).toDestination();
    this.delay = new tone.PingPongDelay({
      delayTime: "8n.",
      feedback: 0.35,
      wet: 0.25,
    }).connect(this.reverb);
    this.synth = new tone.PolySynth(tone.Synth, {
      envelope: { attack: 0.15, decay: 0.25, sustain: 0.8, release: 1.8 },
    }).connect(this.filter);
    this.filter.connect(this.delay);
  }

  /** Has to run right after a click or a key press. */
  unlock() {
    return this.tone.start();
  }

  setPalette(palette: PaletteName) {
    const { oscillator, volume, decay, echo } = VOICES[palette];
    this.palette = palette;
    this.synth.set({ oscillator: { type: oscillator }, volume });
    this.reverb.decay = decay;
    this.delay.feedback.value = echo;
  }

  /** Depth runs from 0 far away to 1 inside the set. */
  play({ x, y }: { x: number; y: number }, depth: number) {
    const now = performance.now();
    if (now - this.lastTime < MIN_GAP_MS) return;
    if (this.tone.getContext().state !== "running") return;
    this.lastTime = now;

    const { root, drones } = VOICES[this.palette];
    if (depth === 1) {
      const index = Math.floor(Math.abs(x * 1.5 + y) * drones.length);
      this.filter.frequency.rampTo(400, 0.1);
      this.start(root - 12 + drones[index % drones.length], "2n", 0.05);
      return;
    }
    const notes = getNotes(this.palette);
    const index = Math.floor(depth * notes.length * 1.2);
    const brightness = 300 + Math.hypot(x, y) * 1000 + depth * 800;
    this.filter.frequency.rampTo(Math.min(2200, brightness), 0.15);
    this.start(
      notes[Math.min(notes.length - 1, index)],
      "4n",
      0.04 + (1 - depth) * 0.08,
    );
  }

  private start(note: number, duration: string, velocity: number) {
    const frequency = this.tone.Frequency(note, "midi").toFrequency();
    this.synth.triggerAttackRelease(frequency, duration, undefined, velocity);
  }

  dispose() {
    for (const node of [this.synth, this.filter, this.delay, this.reverb]) {
      node.dispose();
    }
  }
}
