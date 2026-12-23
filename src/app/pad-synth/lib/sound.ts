// `gain` evens out how loud the waveforms sound, in decibels.
export const WAVEFORMS = {
  sine: { gain: 3, color: "#2b7fff" },
  triangle: { gain: 5, color: "#00bc7d" },
  square: { gain: -2, color: "#fe9a00" },
  sawtooth: { gain: 0, color: "#fb2c36" },
};

export type Waveform = keyof typeof WAVEFORMS;

export const DIVISION_LABELS = { "16n": "1/16", "8n": "1/8", "4n": "1/4" };

/** A note length, in Tone's notation. */
export type Division = keyof typeof DIVISION_LABELS;

const DIVISIONS = Object.keys(DIVISION_LABELS) as Division[];

export const nextDivision = (division: Division) =>
  DIVISIONS[(DIVISIONS.indexOf(division) + 1) % DIVISIONS.length];

export const RANGES = {
  volume: { min: -30, max: 0, step: 1 },
  reverb: { min: 0, max: 1, step: 0.05 },
  echo: { min: 0, max: 0.6, step: 0.05 },
  // Any slower, and quarter note echoes outlast Tone's one second limit.
  tempo: { min: 60, max: 200, step: 1 },
};

export type Sound = {
  waveform: Waveform;
  /** In decibels. The lowest setting is silent. */
  volume: number;
  reverb: number;
  echo: number;
  echoTime: Division;
  /** Beats per minute, for the echo and the arpeggiator. */
  tempo: number;
};

export const DEFAULT_SOUND: Sound = {
  waveform: "triangle",
  volume: -10,
  reverb: 0.2,
  echo: 0.05,
  echoTime: "8n",
  tempo: 120,
};
