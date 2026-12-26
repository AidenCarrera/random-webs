import { PASSAGES } from "./passages";

/** What counts as a word when measuring speed. */
const WORD_LENGTH = 5;
/** Rivals speed up and slow down by up to this share of the track. */
const SWAY = 0.035;

/** The words per minute of both rivals. */
export const MODES = {
  ROOKIE: [35, 45],
  PRO: [55, 68],
  CYBER: [80, 92],
};

/** In a rival race, the others drive around your own record. */
export type Mode = keyof typeof MODES | "RIVAL";

export const getRivalSpeeds = (mode: Mode, best: number) =>
  mode === "RIVAL"
    ? [Math.round(best * 0.94), Math.round(best * 1.04)]
    : MODES[mode];

/** Every lap is another passage. */
export function createText(laps: number) {
  const left: string[] = [...PASSAGES];
  return Array.from({ length: laps }, () => {
    const index = Math.floor(Math.random() * left.length);
    return left.splice(index, 1)[0];
  }).join(" ");
}

export const getWpm = (characters: number, seconds: number) =>
  seconds > 0 ? Math.round(characters / WORD_LENGTH / (seconds / 60)) : 0;

export const getFinishTime = (wpm: number, length: number) =>
  (length / WORD_LENGTH / wpm) * 60;

/** How far a rival is, from 0 to 1. It sways, but always finishes on time. */
export function getRivalProgress(wpm: number, length: number, seconds: number) {
  const steady = Math.min(1, seconds / getFinishTime(wpm, length));
  const sway = Math.sin(seconds * 0.9 + wpm) * SWAY;
  return steady + sway * Math.min(1, 4 * steady * (1 - steady));
}

/** Where the word at this position starts. */
export const getWordStart = (text: string, position: number) =>
  text.lastIndexOf(" ", position - 1) + 1;

/**
 * Compares what's in the text field with the word it should be. Reading the
 * whole word, instead of single keys, is what phone keyboards need.
 */
export function readWord(text: string, position: number, typed: string) {
  const start = getWordStart(text, position);
  let correct = 0;
  while (correct < typed.length && typed[correct] === text[start + correct]) {
    correct++;
  }
  return {
    position: Math.max(position, start + correct),
    isMistake: correct < typed.length,
  };
}

export const getAccuracy = (characters: number, mistakes: number) =>
  characters + mistakes === 0
    ? 100
    : Math.floor((characters / (characters + mistakes)) * 100);
