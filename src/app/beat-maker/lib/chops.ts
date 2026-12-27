import type { Sample } from "../engine/voice.ts";

const WINDOW_SECONDS = 0.01;
const MIN_GAP_SECONDS = 0.09;
const MAX_CHOPS = 16;

/** Where a sound gets suddenly louder, from 0 to 1. Always starts at 0. */
export function findAttacks({ channels: [data] }: Sample, sampleRate: number) {
  const size = Math.round(WINDOW_SECONDS * sampleRate);
  const levels = Array.from(
    { length: Math.floor(data.length / size) },
    (_, i) => {
      let sum = 0;
      for (let j = i * size; j < (i + 1) * size; j++) sum += data[j] ** 2;
      return Math.sqrt(sum / size);
    },
  );
  const loudest = Math.max(...levels);
  const gap = MIN_GAP_SECONDS / WINDOW_SECONDS;

  const attacks: { index: number; jump: number }[] = [];
  let quiet = 0;
  levels.forEach((level, index) => {
    const jump = level - quiet;
    const last = attacks.at(-1);
    if (jump > loudest * 0.12 && index - (last?.index ?? -gap) >= gap) {
      attacks.push({ index, jump });
    }
    quiet += (level - quiet) * 0.35;
  });

  const strongest = attacks
    .toSorted((a, b) => b.jump - a.jump)
    .slice(0, MAX_CHOPS - 1)
    // A little early, so the attack itself isn't cut into.
    .map(({ index }) => Math.max(0, index - 0.5) / levels.length)
    .filter((position) => position > 0.01);
  return [0, ...strongest].toSorted((a, b) => a - b);
}

export function splitEvenly(count: number) {
  return Array.from({ length: count }, (_, index) => index / count);
}

/** The musical length a loop was most likely made at, in steps. */
export function guessSteps(seconds: number, bpm: number) {
  const steps = (seconds * bpm * 4) / 60;
  return 2 ** Math.min(6, Math.max(2, Math.round(Math.log2(steps))));
}
