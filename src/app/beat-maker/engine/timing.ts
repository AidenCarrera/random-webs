import type { Note, Scene } from "../lib/beat.ts";

export const STEPS_PER_BEAT = 4;
export const STEPS_PER_BAR = 16;

/** A note as it gets played: swung, and with its roll spread out. */
export type Hit = {
  note: Note;
  time: number;
  length: number;
  velocity: number;
};

/** Moves every second step later, and everything around it along. */
export function applySwing(step: number, swing: number) {
  const pair = Math.floor(step / 2) * 2;
  const position = step - pair;
  const middle = swing / 50;
  return position < 1
    ? pair + position * middle
    : pair + middle + (position - 1) * (2 - middle);
}

export function toHits(notes: Note[], swing: number): Hit[] {
  return notes.flatMap((note) => {
    const start = applySwing(note.at, swing);
    const length =
      (applySwing(note.at + note.length, swing) - start) / note.roll;
    return Array.from({ length: note.roll }, (_, index) => ({
      note,
      time: start + index * length,
      length,
      velocity: note.velocity * (index === 0 ? 1 : 0.8),
    }));
  });
}

/** The pattern whose clip a track plays, or null if it sits this one out. */
export function getClipPattern(scene: Scene, trackId: string) {
  const swap = scene.swaps[trackId];
  return swap === undefined ? scene.pattern : swap;
}
