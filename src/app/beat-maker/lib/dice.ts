import { STEPS_PER_BAR } from "../engine/timing.ts";
import { FIRST_CHOP } from "../engine/voice.ts";
import type { Beat, Note, Track } from "./beat.ts";
import { createNote, getHomePitch } from "./edits.ts";
import { parseHits } from "./notation.ts";
import { getChord, getScalePitch } from "./scales.ts";
import type { Category, Sound } from "./sounds.ts";

/** Boom bap and friends, four on the floor, or half-time like trap. */
type Feel = "back" | "four" | "half";

const PARTS: Record<Feel, Partial<Record<Category, string[]>>> = {
  back: {
    kick: [
      "X......x..X.....",
      "X.x....x..X.....",
      "X.....x...x..x..",
      "X..x......X.....",
      "X.......x.X....x",
      "X.....xx..x.....",
    ],
    snare: [
      "....X.......X...",
      "....X.......X..o",
      "....X..o.o..X...",
      "....X..o....X.o.",
    ],
    clap: ["....X.......X...", "............X..."],
    hat: [
      "x.o.x.o.x.o.x.o.",
      "x.x.x.xox.x.x.x.",
      "xoxoxoxoxoxoxoxo",
      "x.x.x.x.x.xox.2.",
      "x..ox..ox..ox.x.",
    ],
    perc: [
      "......x.......x.",
      "..x..x....x..?..",
      "x.....?...x.....",
      "...x......x..x..",
    ],
    cymbal: ["X...............", "x...x...x...x..."],
  },
  four: {
    kick: [
      "X...X...X...X...",
      "X...X...X...X..o",
      "X...X..oX...X...",
      "X..x..x...x..x..",
    ],
    snare: ["....X.......X...", "....X..o....X...", "............X..o"],
    clap: ["....X.......X...", "....X.......X.o."],
    hat: [
      "..X...X...X...X.",
      "x.X.x.X.x.X.x.X.",
      "oxXxoxXxoxXxoxXx",
      "..X..xX...X..xX.",
    ],
    perc: [
      "x..x..x...x..x..",
      "..x..x..x..x..x.",
      ".x....x..x....x.",
      "x..?..x...x..?..",
    ],
    cymbal: ["X...............", "..x...x...x...x."],
  },
  half: {
    kick: [
      "X.........x.....",
      "X.....x...x.....",
      "X..x......x..x..",
      "X......x......x.",
      "X.x.......x.....",
    ],
    snare: ["........X.......", "........X......o", "........X.....x."],
    clap: ["........X......."],
    hat: [
      "x.x.x.x.x.x.x.x.",
      "x.x.x.xxx.x.2.2.",
      "x..x..x.x..x..x.",
      "x.x.3.x.x.x.x222",
      "x.x.x.x4x.x.x.3.",
      "x.xxx.x.x.x.6.x.",
    ],
    perc: [
      "......x......x..",
      "...x......x.....",
      "............x.x.",
      "..?...x.....?...",
    ],
    cymbal: ["X..............."],
  },
};

const BASS_RHYTHMS = [
  "X.....x...x.....",
  "X..x..x...x.....",
  "X.....x......x..",
  "x..x..x.x..x..x.",
];
const CHORD_RHYTHMS = [[0], [0, 10], [0, 6], [0, 3, 6, 10], [2, 6, 10, 14]];
const MELODY_RHYTHMS = [
  "x..x..x...x.....",
  "x.x...x.x.....x.",
  "..x..x..x.x.....",
  "x.....x.x..x....",
];
/** Scale steps above the key, one chord for each bar. */
const PROGRESSIONS = [
  [0, 5, 3, 4],
  [0, 0, 5, 4],
  [0, 3, 5, 4],
  [0, 5, 2, 6],
  [3, 4, 0, 0],
];

const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)];

type RollOptions = {
  beat: Beat;
  track: Track;
  sound: Sound;
  bars: number;
};

function getFeel(bpm: number): Feel {
  if (bpm < 112) return "back";
  return bpm < 135 ? "four" : "half";
}

/** Makes up a part that fits the tempo, the key, and what the sound is for. */
export function rollClip({ beat, track, sound, bars }: RollOptions): Note[] {
  const home = getHomePitch(sound, beat);
  // The bass and the chords only agree if both follow the same bars.
  const progression = PROGRESSIONS[getSeed(beat) % PROGRESSIONS.length];
  const getRoot = (at: number) =>
    progression[Math.floor(at / STEPS_PER_BAR) % progression.length];

  /** Two bars at most, so there is something to recognize. */
  const spread = (parts: string[]) => {
    const first = pick(parts);
    return parseHits(
      bars > 1 ? first + pick([first, pick(parts)]) : first,
      bars,
    );
  };
  const humanize = (note: Note): Note => ({
    ...note,
    velocity: Math.min(1, note.velocity * (0.9 + Math.random() * 0.2)),
  });

  if (track.chops.length > 0) {
    return spread(MELODY_RHYTHMS).map((note) => ({
      ...note,
      pitch: FIRST_CHOP + Math.floor(Math.random() * track.chops.length),
      length: 2,
    }));
  }

  if (sound.category === "bass") {
    const hits = spread(BASS_RHYTHMS);
    return hits.map((note, index) => {
      const next = hits[index + 1]?.at ?? bars * STEPS_PER_BAR;
      const degree = getRoot(note.at) + (Math.random() < 0.12 ? 4 : 0);
      const pitch = getScalePitch(degree, beat, home);
      return {
        ...note,
        pitch: pitch > home + 7 ? pitch - 12 : pitch,
        length: Math.min(next - note.at, 6),
      };
    });
  }

  if (sound.category === "keys") {
    const isMelody = Math.random() < 0.5;
    if (isMelody) {
      let degree = pick([0, 2, 4]);
      return spread(MELODY_RHYTHMS).map((note) => {
        degree = Math.min(
          8,
          Math.max(-2, degree + pick([-2, -1, -1, 1, 1, 2])),
        );
        const pitch = getScalePitch(degree, beat, home);
        return humanize({ ...note, pitch, length: 2 });
      });
    }
    const rhythm = pick(CHORD_RHYTHMS);
    return Array.from({ length: bars }, (_, bar) =>
      rhythm.flatMap((at, index) => {
        const start = bar * STEPS_PER_BAR + at;
        const root = getScalePitch(getRoot(start), beat, home);
        const length = (rhythm[index + 1] ?? STEPS_PER_BAR) - at;
        return getChord(root, 4, beat).map((pitch) =>
          humanize(
            createNote(start, {
              // Kept close together, the way hands would play it.
              pitch: pitch > home + 9 ? pitch - 12 : pitch,
              length: Math.max(1, length - 0.5),
              velocity: 0.65,
            }),
          ),
        );
      }),
    ).flat();
  }

  const parts = PARTS[getFeel(beat.bpm)];
  if (sound.category === "fx") {
    const length = sound.isLoop ? bars * STEPS_PER_BAR : 1;
    return [createNote(0, { length })];
  }
  return spread(parts[sound.category] ?? parts.perc!).map(humanize);
}

function getSeed({ id }: Beat) {
  return [...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0);
}
