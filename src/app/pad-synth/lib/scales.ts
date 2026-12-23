/** Each scale as semitones above its key. */
export const SCALES = {
  Major: [0, 2, 4, 5, 7, 9, 11],
  Minor: [0, 2, 3, 5, 7, 8, 10],
  Pentatonic: [0, 2, 4, 7, 9],
  Blues: [0, 3, 5, 6, 7, 10],
};

export type ScaleName = keyof typeof SCALES;

/** Keys count semitones above C. */
export const KEYS = Array.from({ length: 12 }, (_, key) => key);

const FLATS = "C Db D Eb E F Gb G Ab A Bb B".split(" ");
const SHARPS = "C C# D D# E F F# G G# A A# B".split(" ");
// G, D, A, E, and B major. Every other key is written with flats.
const SHARP_MAJORS = [7, 2, 9, 4, 11];

function getNames(scale: ScaleName, key: number) {
  // Minor keys are written like the major key three semitones up.
  const isMinor = scale === "Minor" || scale === "Blues";
  const major = (key + (isMinor ? 3 : 0)) % 12;
  return SHARP_MAJORS.includes(major) ? SHARPS : FLATS;
}

export const getKeyName = (scale: ScaleName, key: number) =>
  getNames(scale, key)[key];

/** The octaves a grid's first pad can start on. */
export function getOctaves(scale: ScaleName, padCount: number) {
  const span = Math.ceil(padCount / SCALES[scale].length);
  return {
    min: 1,
    // Big grids start lower, so their last pads aren't painfully high.
    usual: Math.max(1, Math.min(4, 8 - span)),
    max: Math.max(1, 9 - span),
  };
}

/** The note `step` places up a scale, such as "Eb4". */
export function noteAt(
  scale: ScaleName,
  key: number,
  octave: number,
  step: number,
) {
  const semitones = SCALES[scale];
  // Keys from G up start below C, so that no key sits far from the others.
  const start = octave * 12 + (key > 6 ? key - 12 : key);
  const pitch =
    start +
    semitones[step % semitones.length] +
    Math.floor(step / semitones.length) * 12;
  return `${getNames(scale, key)[pitch % 12]}${Math.floor(pitch / 12)}`;
}

/** Three notes, each skipping one step of the scale. */
export const chordOn = (step: number) => [step, step + 2, step + 4];
