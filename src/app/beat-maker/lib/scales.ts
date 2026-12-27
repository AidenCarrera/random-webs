export const KEY_NAMES = "C C# D D# E F F# G G# A A# B".split(" ");

/** Semitones above the key. */
export const SCALES = {
  Minor: [0, 2, 3, 5, 7, 8, 10],
  Major: [0, 2, 4, 5, 7, 9, 11],
  Dorian: [0, 2, 3, 5, 7, 9, 10],
  Phrygian: [0, 1, 3, 5, 7, 8, 10],
  "Harmonic minor": [0, 2, 3, 5, 7, 8, 11],
  Pentatonic: [0, 3, 5, 7, 10],
  Blues: [0, 3, 5, 6, 7, 10],
  Chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
} satisfies Record<string, number[]>;

export type ScaleName = keyof typeof SCALES;

export type Tonality = { key: number; scale: ScaleName };

/** Reads names like C4, F#2, or Bb3. */
export function parseNote(name: string) {
  const [, letter, accidental, octave] = /^([A-G])(#|b)?(\d)$/.exec(name)!;
  const shift = { "#": 1, b: -1 }[accidental] ?? 0;
  return KEY_NAMES.indexOf(letter) + shift + (Number(octave) + 1) * 12;
}

export function getNoteName(pitch: number) {
  return `${KEY_NAMES[pitch % 12]}${Math.floor(pitch / 12) - 1}`;
}

export function isInScale(pitch: number, { key, scale }: Tonality) {
  return SCALES[scale].includes((((pitch - key) % 12) + 12) % 12);
}

/** Counts up the scale from the key nearest to a pitch. Can go below zero. */
export function getScalePitch(
  degree: number,
  { key, scale }: Tonality,
  near: number,
) {
  const steps = SCALES[scale];
  const octave = Math.floor(degree / steps.length);
  const root = near - ((((near - key + 6) % 12) + 12) % 12) + 6;
  return root + octave * 12 + steps[degree - octave * steps.length];
}

/** Stacks every other note of the scale, starting on a pitch. */
export function getChord(pitch: number, size: number, tonality: Tonality) {
  // Every other note of all twelve would only be a cluster.
  if (tonality.scale === "Chromatic") tonality = { key: pitch, scale: "Minor" };
  const pitches = [pitch];
  let next = pitch;
  while (pitches.length < size) {
    let skipped = 0;
    do {
      next++;
      if (isInScale(next, tonality)) skipped++;
    } while (skipped < 2);
    pitches.push(next);
  }
  return pitches;
}
