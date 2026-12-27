import type { ScaleName } from "./scales.ts";

export type Note = {
  id: string;
  /** In steps, sixteen to a bar. Fractions sit off the grid. */
  at: number;
  length: number;
  /** A MIDI note. On a chopped sound, it picks the chop instead. */
  pitch: number;
  velocity: number;
  /** How likely it is to play, from 0 to 1. */
  chance: number;
  /** How many hits it is split into. */
  roll: number;
};

export type Track = {
  id: string;
  name: string;
  color: string;
  sound: string;

  /** In semitones. */
  tune: number;
  /** The part of the sound that plays, from 0 to 1. */
  start: number;
  end: number;
  /** In seconds. */
  attack: number;
  /** How much of the sound is left before it fades out, from 0 to 1. */
  hold: number;
  isReversed: boolean;
  /** Stops when the note ends, instead of playing to the end of the sound. */
  isGated: boolean;
  /** One note at a time. Overlapping notes slide into each other. */
  isMono: boolean;
  /** In seconds. */
  glide: number;
  /** Tracks in the same group cut each other off. Zero is no group. */
  choke: number;
  /** Where each chop starts, from 0 to 1. Empty for a whole sound. */
  chops: number[];

  drive: number;
  /** Below zero removes highs, above zero removes lows. */
  tone: number;
  level: number;
  pan: number;
  echo: number;
  reverb: number;
  /** How far the level dips on every hit of the beat's pump track. */
  pump: number;
  isMuted: boolean;
  isSoloed: boolean;
};

export type Pattern = {
  id: string;
  bars: number;
  /** Notes by track, in no particular order. */
  clips: Record<string, Note[]>;
};

/** One pattern playing, except for tracks that borrow another one's clip. */
export type Scene = {
  pattern: string;
  /** The pattern a track plays instead, or null to sit out. */
  swaps: Record<string, string | null>;
};

export type Section = Scene & { id: string; bars: number };

export type Beat = {
  id: string;
  name: string;
  bpm: number;
  /** 50 is straight, and 66 is a triplet feel. */
  swing: number;
  /** Semitones above C. */
  key: number;
  scale: ScaleName;
  tracks: Track[];
  patterns: Pattern[];
  song: Section[];
  level: number;
  /** How hard the whole mix is squeezed together, from 0 to 1. */
  glue: number;
  /** The time between echoes, in steps. */
  echoSteps: number;
  /** How long the reverb rings, from 0 to 1. */
  space: number;
  pumpFrom: string;
};
