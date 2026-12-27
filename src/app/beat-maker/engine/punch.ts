import { DelayLine } from "./delay-line.ts";
import { Filter } from "./filter.ts";

type Effect =
  /** Loops the last few steps. */
  | { kind: "loop"; steps: number }
  /** Plays on at another speed, over some seconds. */
  | { kind: "speed"; speed: number; seconds: number }
  | { kind: "gate"; steps: number }
  | { kind: "crush"; frames: number }
  | { kind: "sweep"; half: "low" | "high"; cutoff: number }
  /** Sends everything off into an effect. */
  | { kind: "throw"; into: "echo" | "reverb" };

/** Effects on the whole mix, for as long as a pad is held. */
export const PUNCHES = {
  "Loop 1/4": { kind: "loop", steps: 4 },
  "Loop 1/8": { kind: "loop", steps: 2 },
  "Loop 1/16": { kind: "loop", steps: 1 },
  "Loop 1/32": { kind: "loop", steps: 0.5 },
  Triplets: { kind: "loop", steps: 4 / 3 },
  Reverse: { kind: "speed", speed: -1, seconds: 0 },
  "Half speed": { kind: "speed", speed: 0.5, seconds: 0 },
  "Tape stop": { kind: "speed", speed: 0, seconds: 0.35 },
  "Gate 1/8": { kind: "gate", steps: 2 },
  "Gate 1/16": { kind: "gate", steps: 1 },
  Crush: { kind: "crush", frames: 9 },
  Grind: { kind: "crush", frames: 28 },
  "Low pass": { kind: "sweep", half: "low", cutoff: 260 },
  "High pass": { kind: "sweep", half: "high", cutoff: 1400 },
  Echo: { kind: "throw", into: "echo" },
  Wash: { kind: "throw", into: "reverb" },
} satisfies Record<string, Effect>;

export type PunchName = keyof typeof PUNCHES;

const MEMORY_SECONDS = 10;
const SMOOTH = 0.008;

/** Plays a copy of a moment ago instead of the live sound. */
type Head = { name: PunchName } & (
  | { kind: "loop"; slice: Float32Array[]; phase: number }
  | {
      kind: "speed";
      /** Frames behind the live sound. */
      behind: number;
      speed: number;
      target: number;
      seconds: number;
    }
);

export class Punch {
  /** How much of the mix goes into the echo and reverb. */
  throws = { echo: 0, reverb: 0 };
  private held = new Set<PunchName>();
  private memory: [DelayLine, DelayLine];
  private sampleRate: number;
  private head: Head | null = null;
  private wet = 0;
  private gate = 1;
  private crushed = { left: 0, right: 0, age: 0 };
  private sweeps: Record<"low" | "high", { cutoff: number; filters: Filter[] }>;

  constructor(sampleRate: number) {
    const frames = MEMORY_SECONDS * sampleRate;
    this.sampleRate = sampleRate;
    this.memory = [new DelayLine(frames), new DelayLine(frames)];
    const createFilters = () => [
      new Filter(sampleRate),
      new Filter(sampleRate),
    ];
    this.sweeps = {
      low: { cutoff: 18000, filters: createFilters() },
      high: { cutoff: 20, filters: createFilters() },
    };
  }

  hold(name: PunchName, step: number, stepsPerFrame: number) {
    this.held.add(name);
    const effect: Effect = PUNCHES[name];
    if (effect.kind === "loop") {
      // Repeats the last full slice, in time with the beat.
      const frames = Math.round(effect.steps / stepsPerFrame);
      const phase = Math.round((step % effect.steps) / stepsPerFrame) % frames;
      const slice = this.memory.map((line) =>
        Float32Array.from({ length: frames }, (_, i) =>
          line.read(phase + frames - 1 - i),
        ),
      );
      this.head = { name, kind: "loop", slice, phase };
      this.wet = 0;
    } else if (effect.kind === "speed") {
      this.head = {
        name,
        kind: "speed",
        behind: 0,
        speed: effect.seconds > 0 ? 1 : effect.speed,
        target: effect.speed,
        seconds: effect.seconds,
      };
      this.wet = 0;
    }
  }

  release(name: PunchName) {
    this.held.delete(name);
  }

  render(
    left: Float32Array,
    right: Float32Array,
    frames: number,
    step: number,
    stepsPerFrame: number,
  ) {
    const effects = [...this.held].map((name): Effect => PUNCHES[name]);
    this.renderHead(left, right, frames);
    this.renderSweeps(left, right, frames, effects);

    const gate = effects.find((effect) => effect.kind === "gate");
    const crush = effects.find((effect) => effect.kind === "crush");
    for (let i = 0; i < frames; i++) {
      if (gate || this.gate < 0.999) {
        const position = step + i * stepsPerFrame;
        const isOpen = !gate || (position / gate.steps) % 1 < 0.5;
        this.gate += ((isOpen ? 1 : 0) - this.gate) * SMOOTH;
        left[i] *= this.gate;
        right[i] *= this.gate;
      }
      if (crush) {
        const { crushed } = this;
        if (crushed.age++ >= crush.frames) {
          crushed.age = 0;
          crushed.left = Math.round(left[i] * 24) / 24;
          crushed.right = Math.round(right[i] * 24) / 24;
        }
        left[i] = crushed.left;
        right[i] = crushed.right;
      }
    }

    for (const into of ["echo", "reverb"] as const) {
      const isHeld = effects.some(
        (effect) => effect.kind === "throw" && effect.into === into,
      );
      this.throws[into] += ((isHeld ? 1 : 0) - this.throws[into]) * 0.12;
    }
  }

  private renderHead(left: Float32Array, right: Float32Array, frames: number) {
    const { head, memory } = this;
    const isHeld = head && this.held.has(head.name);
    for (let i = 0; i < frames; i++) {
      memory[0].write(left[i]);
      memory[1].write(right[i]);
      if (!head) continue;
      this.wet += ((isHeld ? 1 : 0) - this.wet) * SMOOTH;
      const [l, r] = this.readHead(head);
      left[i] += (l - left[i]) * this.wet;
      right[i] += (r - right[i]) * this.wet;
    }
    if (head && !isHeld && this.wet < 0.001) this.head = null;
  }

  private readHead(head: Head) {
    if (head.kind === "loop") {
      const { slice, phase } = head;
      const [{ length }] = slice;
      // Short enough to keep the punch of a drum at the start.
      const gain = Math.min(1, (phase + 1) / 16, (length - phase) / 64);
      head.phase = (phase + 1) % length;
      return slice.map((channel) => channel[phase] * gain);
    }
    if (head.seconds > 0) {
      const frames = head.seconds * 0.4 * this.sampleRate;
      head.speed += (head.target - head.speed) / frames;
    }
    const longest = (MEMORY_SECONDS - 1) * this.sampleRate;
    head.behind = Math.min(longest, head.behind + 1 - head.speed);
    // A record that has stopped makes no sound.
    const gain = Math.min(1, Math.abs(head.speed) * 4);
    return this.memory.map((line) => line.read(head.behind) * gain);
  }

  private renderSweeps(
    left: Float32Array,
    right: Float32Array,
    frames: number,
    effects: Effect[],
  ) {
    for (const half of ["low", "high"] as const) {
      const sweep = this.sweeps[half];
      const held = effects.find(
        (effect) => effect.kind === "sweep" && effect.half === half,
      );
      const rest = half === "low" ? 18000 : 20;
      const target = held?.kind === "sweep" ? held.cutoff : rest;
      sweep.cutoff *= (target / sweep.cutoff) ** (held ? 0.012 : 0.08);
      if (!held && Math.abs(Math.log(sweep.cutoff / rest)) < 0.05) continue;
      [left, right].forEach((channel, side) => {
        const filter = sweep.filters[side];
        filter.setCutoff(sweep.cutoff);
        for (let i = 0; i < frames; i++) {
          filter.process(channel[i]);
          channel[i] = filter[half];
        }
      });
    }
  }
}
