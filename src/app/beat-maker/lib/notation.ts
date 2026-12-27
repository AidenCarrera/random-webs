import { STEPS_PER_BAR } from "../engine/timing.ts";
import type { Note } from "./beat.ts";
import { createNote } from "./edits.ts";
import { parseNote } from "./scales.ts";

const HITS: Record<string, Partial<Note>> = {
  X: { velocity: 1 },
  x: { velocity: 0.75 },
  o: { velocity: 0.45 },
  "?": { velocity: 0.6, chance: 0.5 },
};

/**
 * Reads a drum part with one letter for each step. "X" is loud, "x" normal, and
 * "o" soft. A "?" plays half of the time, and a number is a roll with that many
 * hits. Spaces are ignored, and short parts repeat.
 */
export function parseHits(part: string, bars: number): Note[] {
  const letters = part.replaceAll(" ", "");
  return Array.from({ length: bars * STEPS_PER_BAR }, (_, step) => {
    const letter = letters[step % letters.length];
    if (letter === ".") return [];
    const roll = Number(letter);
    return createNote(step, roll ? { velocity: 0.7, roll } : HITS[letter]);
  }).flat();
}

/** Reads notes and chords like "0:C3+Eb3+G3:8", as step, pitches, and length. */
export function parseNotes(part: string): Note[] {
  return part
    .trim()
    .split(/\s+/)
    .flatMap((word) => {
      const [at, names, length, velocity = "0.8"] = word.split(":");
      return names.split("+").map((name) =>
        createNote(Number(at), {
          pitch: parseNote(name),
          length: Number(length),
          velocity: Number(velocity),
        }),
      );
    });
}
