type Note = [frequency: number, seconds: number];

const TUNES = {
  boot: {
    wave: "square",
    notes: [
      [1046.5, 0.07],
      [2093, 0.4],
    ],
  },
  click: { wave: "triangle", notes: [[1500, 0.02]] },
  clunk: {
    wave: "triangle",
    notes: [
      [190, 0.04],
      [110, 0.07],
    ],
  },
  land: { wave: "triangle", notes: [[196, 0.09]] },
  perfect: {
    wave: "square",
    notes: [
      [523.25, 0.05],
      [783.99, 0.1],
    ],
  },
  dig: { wave: "sawtooth", notes: [[90, 0.04]] },
  crack: {
    wave: "sawtooth",
    notes: [
      [160, 0.03],
      [70, 0.06],
    ],
  },
  gem: {
    wave: "square",
    notes: [
      [987.77, 0.06],
      [1318.51, 0.14],
    ],
  },
  flip: { wave: "triangle", notes: [[330, 0.03]] },
  bump: {
    wave: "square",
    notes: [
      [660, 0.03],
      [990, 0.05],
    ],
  },
  select: { wave: "square", notes: [[880, 0.05]] },
  feed: {
    wave: "sine",
    notes: [
      [261.63, 0.06],
      [329.63, 0.06],
      [392, 0.06],
      [523.25, 0.12],
    ],
  },
  cuddle: {
    wave: "triangle",
    notes: [
      [587.33, 0.08],
      [698.46, 0.08],
      [880, 0.12],
    ],
  },
  clean: {
    wave: "triangle",
    notes: [
      [650, 0.08],
      [750, 0.1],
    ],
  },
  sleep: {
    wave: "sine",
    notes: [
      [523.25, 0.15],
      [392, 0.2],
      [261.63, 0.35],
    ],
  },
  miss: { wave: "square", notes: [[146.83, 0.12]] },
  levelUp: {
    wave: "square",
    notes: [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.5].map(
      (frequency) => [frequency, 0.06],
    ),
  },
  gone: {
    wave: "sawtooth",
    notes: [
      [293.66, 0.18],
      [220, 0.18],
      [146.83, 0.45],
    ],
  },
} satisfies Record<string, { wave: OscillatorType; notes: Note[] }>;

export type Tune = keyof typeof TUNES;

const LOUDEST = 0.07;
/** A sound that had to wait longer for permission is out of date. */
const MAX_WAIT_MS = 250;

let context: AudioContext | undefined;
let output: GainNode | undefined;

/** Browsers only allow sound from a press on, and from the end of a touch. */
export function unlockSound() {
  if (!context) {
    context = new AudioContext();
    output = context.createGain();
    output.connect(context.destination);
  }
  if (context.state !== "running") void context.resume();
}

/** The volume goes from 0 to 1. */
export function playTune(name: Tune, volume: number, pitch = 1) {
  if (!context || !output || volume === 0) return;
  output.gain.value = LOUDEST * volume ** 1.6;
  if (context.state === "running") {
    schedule(context, output, name, pitch);
    return;
  }
  const askedAt = performance.now();
  const [readyContext, readyOutput] = [context, output];
  void context.resume().then(() => {
    if (performance.now() - askedAt < MAX_WAIT_MS)
      schedule(readyContext, readyOutput, name, pitch);
  });
}

function schedule(
  context: AudioContext,
  output: AudioNode,
  name: Tune,
  pitch: number,
) {
  const { wave, notes } = TUNES[name];
  let start = context.currentTime;
  for (const [frequency, seconds] of notes as Note[]) {
    const oscillator = context.createOscillator();
    const volume = context.createGain();
    oscillator.type = wave;
    oscillator.frequency.value = frequency * pitch;
    volume.gain.setValueAtTime(1, start);
    volume.gain.exponentialRampToValueAtTime(0.01, start + seconds);
    oscillator.connect(volume).connect(output);
    oscillator.start(start);
    oscillator.stop(start + seconds);
    start += seconds;
  }
}
