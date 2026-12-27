import type { Beat, Pattern, Section, Track } from "./beat.ts";
import { createId } from "./edits.ts";
import { parseHits, parseNotes } from "./notation.ts";
import { KEY_NAMES, type ScaleName } from "./scales.ts";
import { getSound } from "./sounds.ts";
import { createTrack, getNextColor } from "./tracks.ts";

type StarterTrack = {
  name: string;
  sound: string;
  /** Its part in each pattern, in the notation of `notation.ts`. */
  parts: string[];
  mix?: Partial<Track>;
};

export type Starter = {
  name: string;
  bpm: number;
  swing: number;
  key: string;
  scale: ScaleName;
  bars: number;
  tracks: StarterTrack[];
  /** Pattern, bars, and the tracks that sit out. */
  song: [pattern: string, bars: number, without?: string[]][];
  mix?: Partial<Beat>;
  isBlank?: boolean;
};

const LETTERS = "ABC";

export function createStarter(starter: Starter): Beat {
  const { name, bpm, swing, key, scale, bars, song, mix } = starter;
  const tracks: Track[] = [];
  for (const { name: trackName, sound, mix: changes } of starter.tracks) {
    tracks.push(
      createTrack(getSound(sound)!, createId(), getNextColor(tracks), {
        name: trackName,
        ...changes,
      }),
    );
  }

  const patternCount = Math.max(...starter.tracks.map((it) => it.parts.length));
  const patterns: Pattern[] = Array.from(
    { length: patternCount },
    (_, index) => ({
      id: createId(),
      bars,
      clips: Object.fromEntries(
        starter.tracks.map(({ parts }, trackIndex) => {
          const part = parts[index] ?? "";
          const notes = part.includes(":")
            ? parseNotes(part)
            : part
              ? parseHits(part, bars)
              : [];
          return [tracks[trackIndex].id, notes];
        }),
      ),
    }),
  );

  const sections: Section[] = song.map(([letter, length, without = []]) => ({
    id: createId(),
    pattern: patterns[LETTERS.indexOf(letter)].id,
    bars: length,
    swaps: Object.fromEntries(
      tracks
        .filter((track) => without.includes(track.name))
        .map((track) => [track.id, null]),
    ),
  }));

  return {
    id: createId(),
    name: starter.isBlank ? "Untitled" : name,
    bpm,
    swing,
    key: KEY_NAMES.indexOf(key),
    scale,
    tracks,
    patterns,
    song: sections,
    level: 0.9,
    glue: 0.3,
    echoSteps: 3,
    space: 0.4,
    pumpFrom: tracks[0].id,
    ...mix,
  };
}

const trap: Starter = {
  name: "Trap",
  bpm: 142,
  swing: 50,
  key: "F",
  scale: "Harmonic minor",
  bars: 4,
  tracks: [
    {
      name: "Kick",
      sound: "kick-trap-punch",
      parts: [
        "X.........x..... X..x......x..... X.........x..... X..x......x...x.",
        "X.....x...x..... X..x......x..x.. X.....x...x..... X..x..x...x...x.",
        "X............... ................ X............... ..........x...x.",
      ],
      mix: { level: 0.62 },
    },
    {
      name: "Snare",
      sound: "snare-trap",
      parts: [
        "........X.......",
        "........X....... ........X....... ........X....... ........X...x.3.",
        "................ ................ ................ ........X.x.x.xx",
      ],
      mix: { level: 0.56, reverb: 0.08 },
    },
    {
      name: "Clap",
      sound: "clap-wide-trap",
      parts: ["........x.......", "........X.......", ""],
      mix: { level: 0.47 },
    },
    {
      name: "Hats",
      sound: "hat-trap-crisp",
      parts: [
        "x.x.x.x.x.x.x.x. x.x.x.xxx.x.2.2. x.x.x.x.x.x.x.x. x.x.3.x.x.x.x442",
        "x.x.x.x.x.x.3.x. x.x.x.xxx.x.2.2. x.x.x.6.x.x.x.x. x.x.3.x.x.x.4488",
        "x...x...x...x... x...x...x...x... x...x...x...x... x...x...x.x.3.3.",
      ],
      mix: { level: 0.25, pan: 0.12 },
    },
    {
      name: "Open hat",
      sound: "hat-808-open",
      parts: [
        "................ ......x......... ................ ..............x.",
        "................ ......x......... ................ ......x.......x.",
        "",
      ],
      mix: { level: 0.63, pan: -0.15 },
    },
    {
      name: "808",
      sound: "bass-808-warm",
      parts: [
        "0:F1:9:1 10:F1:6 16:F1:3:1 19:Ab1:6 26:C2:6 32:Db2:9:1 42:Db2:6 48:C2:3:1 51:C2:7 58:C2:4 61:C3:3",
        "0:F1:6:1 6:F1:4 10:F1:6 16:F1:3:1 19:Ab1:7 26:C2:3 29:F2:3 32:Db2:6:1 38:Db2:4 42:Ab1:6 48:C2:3:1 51:C2:3 54:C2:4 58:C2:5 62:E2:2",
        "0:F1:16:1 32:Db2:16:1",
      ],
      mix: { level: 0.43 },
    },
    {
      name: "Bell",
      sound: "keys-trap-bell",
      parts: [
        "0:C5:3 3:Ab4:3 6:F4:4 10:G4:3 13:Ab4:3 16:C5:3 19:Ab4:3 22:F4:6 28:Eb4:4 32:Db5:3 35:Ab4:3 38:F4:4 42:Ab4:3 45:C5:3 48:C5:3 51:G4:3 54:E4:6 60:G4:4",
        "0:F5:3 3:C5:3 6:Ab4:4 10:C5:3 13:Eb5:3 16:F5:3 19:C5:3 22:Ab4:6 28:G4:4 32:F5:3 35:Db5:3 38:Ab4:4 42:Db5:3 45:F5:3 48:E5:3 51:C5:3 54:G4:6 60:Bb4:4",
        "0:C5:6 6:Ab4:10 16:G4:6 22:F4:10 32:Db5:6 38:Ab4:10 48:C5:6 54:E4:10",
      ],
      mix: { level: 0.48, echo: 0.3, reverb: 0.25 },
    },
    {
      name: "Choir",
      sound: "keys-choir",
      parts: [
        "0:F3+Ab3+C4:31 32:F3+Ab3+Db4:16 48:E3+G3+C4:16",
        "0:F3+Ab3+C4:16 16:Ab3+C4+Eb4:16 32:F3+Ab3+Db4:16 48:E3+G3+C4:16",
        "0:F3+Ab3+C4:31 32:F3+Ab3+Db4:16 48:E3+G3+C4:16",
      ],
      mix: { level: 0.21, tone: -0.12, reverb: 0.35 },
    },
  ],
  song: [
    ["C", 4, ["Snare", "Hats"]],
    ["A", 8],
    ["B", 8],
    ["C", 4],
    ["A", 8],
    ["B", 8],
    ["C", 4, ["Kick", "Snare", "Hats", "808"]],
  ],
};

const drill: Starter = {
  name: "Drill",
  bpm: 143,
  swing: 50,
  key: "G",
  scale: "Minor",
  bars: 4,
  tracks: [
    {
      name: "Kick",
      sound: "kick-drill-tight",
      parts: [
        "X.....x...x..... ..x...X......x.. X.....x...x..... ..x...X...x.....",
        "X..x......x..... ..x...X......x.. X..x..x...x..... X.....x...x..x..",
        "X............... ................",
      ],
      mix: { level: 0.61 },
    },
    {
      name: "Snare",
      sound: "snare-drill",
      parts: [
        "........X....... ............X...",
        "........X....... ............X... ........X....... ............X.2.",
        "........X....... ............X...",
      ],
      mix: { level: 0.55, reverb: 0.12 },
    },
    {
      name: "Hats",
      sound: "hat-808-closed",
      parts: [
        "x..x..x.x..x..x. x..x..x.x..3..x. x..x..x.x..x..x. x..x..2.x..x..33",
        "x..x..x.x..3..x. x..x..x.x..x..22 x..x..6.x..x..x. x..x..x.x..3.444",
        "",
      ],
      mix: { level: 0.29, pan: 0.15 },
    },
    {
      name: "Rim",
      sound: "perc-808-rim",
      parts: [
        "...x......x..... ......x........x",
        "...x......x..x.. ......x...x....x",
        "...x......x..... ......x........x",
      ],
      mix: { level: 0.31, pan: -0.3, echo: 0.15 },
    },
    {
      name: "808",
      sound: "bass-808-blown",
      parts: [
        "0:G1:6:1 6:G1:4 10:G1:5 14:G2:3 18:Eb2:4 22:Eb2:7:1 29:D2:4 32:G1:6:1 38:G1:4 42:Bb1:6 50:C2:4 54:D2:4:1 58:D2:5 62:F#2:2",
        "0:G1:3:1 3:G1:7 10:G1:5 14:G2:3 18:Eb2:4 22:Eb2:6:1 27:Eb1:5 32:C2:3:1 35:C2:3 38:C2:4 42:C2:5 46:C3:2 48:D2:6:1 54:D2:4 58:D2:3 61:A1:3",
        "0:G1:14:1 16:Eb2:14:1 32:C2:14:1 48:D2:14:1",
      ],
      mix: { level: 0.42, glide: 0.1 },
    },
    {
      name: "Koto",
      sound: "keys-dark-strings",
      parts: [
        "0:G4:3 3:Bb4:3 6:D5:4 10:C5:3 13:Bb4:3 16:G4:3 19:Bb4:3 22:Eb5:6 28:D5:4 32:G4:3 35:Bb4:3 38:D5:4 42:F5:3 45:Eb5:3 48:D5:3 51:C5:3 54:A4:6 60:F#4:4",
        "0:D5:3 3:Bb4:3 6:G4:4 10:Bb4:3 13:D5:3 16:Eb5:3 19:D5:3 22:Bb4:6 28:G4:4 32:C5:3 35:Eb5:3 38:G5:4 42:F5:3 45:Eb5:3 48:D5:6 54:F#4:4 58:A4:3 61:C5:3",
        "0:G4:6 6:D5:10 16:Eb5:6 22:Bb4:10 32:C5:6 38:G4:10 48:D5:6 54:F#4:10",
      ],
      mix: { level: 0.6, echo: 0.22, reverb: 0.22 },
    },
    {
      name: "Strings",
      sound: "keys-chamber-strings",
      parts: [
        "0:G3+Bb3+D4:15 16:G3+Bb3+Eb4:15 32:G3+Bb3+D4:15 48:F#3+A3+D4:15",
        "0:G3+Bb3+D4:15 16:G3+Bb3+Eb4:15 32:G3+C4+Eb4:15 48:F#3+A3+D4:15",
        "0:G3+Bb3+D4:15 16:G3+Bb3+Eb4:15 32:G3+C4+Eb4:15 48:F#3+A3+D4:15",
      ],
      mix: { level: 0.17, attack: 0.06, reverb: 0.35 },
    },
  ],
  song: [
    ["C", 8, ["Kick", "Snare"]],
    ["A", 8],
    ["B", 8],
    ["A", 8, ["Koto"]],
    ["B", 8],
    ["C", 4, ["Kick", "Snare", "Rim", "808"]],
  ],
};

const boomBap: Starter = {
  name: "Boom Bap",
  bpm: 90,
  swing: 58,
  key: "D",
  scale: "Minor",
  bars: 4,
  tracks: [
    {
      name: "Kick",
      sound: "kick-dusty-crate",
      parts: [
        "X......x..X..... X.x....x..X.....",
        "X......x..X....x X.x....x.xX..... X......x..X....x X.x....x..X..x..",
        "X............... X..............x",
      ],
      mix: { level: 0.77 },
    },
    {
      name: "Snare",
      sound: "snare-gravel-crunch",
      parts: [
        "....X.......X... ....X..o....X..o",
        "....X..o....X... ....X..o.o..X..o",
        "",
      ],
      mix: { level: 0.76, reverb: 0.06 },
    },
    {
      name: "Hats",
      sound: "hat-crushed-tin",
      parts: [
        "x.o.x.o.x.o.x.o. x.o.x.oox.o.x.o.",
        "x.oxx.o.x.oox.o. x.o.x.oxx.o.x.x.",
        "x...x...x...x...",
      ],
      mix: { level: 0.52, pan: 0.18 },
    },
    {
      name: "Open hat",
      sound: "hat-half-open",
      parts: [
        "................ ..............x.",
        "................ ......x.......x.",
        "",
      ],
      mix: { level: 0.68, pan: 0.18 },
    },
    {
      name: "Shaker",
      sound: "perc-shaker-push",
      parts: ["", "..x...x...x...x.", ""],
      mix: { level: 0.43, pan: -0.35 },
    },
    {
      name: "Bass",
      sound: "bass-upright",
      parts: [
        "0:D2:5:1 7:D2:2 10:F2:4 14:A2:2 16:Bb1:5:1 23:Bb1:2 26:D2:4 30:F2:2 32:G1:5:1 39:G1:2 42:Bb1:4 46:D2:2 48:A1:5:1 55:A1:2 58:C#2:4 62:E2:2",
        "0:D2:4:1 4:A2:2 7:D2:2 10:C2:3 13:D2:3 16:Bb1:4:1 20:F2:2 23:Bb1:2 26:A1:3 29:Bb1:3 32:G1:4:1 36:D2:2 39:G1:2 42:Bb1:3 45:D2:3 48:A1:4:1 52:E2:2 55:A1:2 58:C#2:3 61:E2:3",
        "0:D2:12 16:Bb1:12 32:G1:12 48:A1:12",
      ],
      mix: { level: 0.56, glide: 0 },
    },
    {
      name: "Keys",
      sound: "keys-felt-upright",
      parts: [
        "0:F4+A4+C5+E5:6 10:F4+A4+C5+E5:4:0.6 16:D4+F4+A4+C5:6 26:D4+F4+A4+C5:4:0.6 32:D4+F4+Bb4:6 42:D4+F4+Bb4:4:0.6 48:C#4+E4+G4+Bb4:6 58:C#4+G4+Bb4:4:0.6",
        "0:F4+A4+C5+E5:4 7:F4+A4+C5+E5:3:0.6 13:E4+A4+C5:3:0.6 16:D4+F4+A4+C5:4 23:D4+F4+A4+C5:3:0.6 32:D4+F4+Bb4:4 39:D4+F4+Bb4:3:0.6 45:D4+G4+Bb4:3:0.6 48:C#4+E4+G4+Bb4:4 55:C#4+G4+Bb4:7:0.6",
        "0:F4+A4+C5+E5:14 16:D4+F4+A4+C5:14 32:D4+F4+Bb4:14 48:C#4+E4+G4+Bb4:14",
      ],
      mix: { level: 0.34, tone: -0.22, reverb: 0.1 },
    },
    {
      name: "Horn",
      sound: "keys-muted-trumpet",
      parts: [
        "",
        "6:A4:2 8:C5:3 11:D5:5 22:C5:2 24:A4:6 38:Bb4:2 40:D5:3 43:C5:5 54:Bb4:2 56:A4:7",
        "6:A4:2 8:C5:3 11:D5:5 38:Bb4:2 40:D5:3 43:C5:5",
      ],
      mix: { level: 0.4, tone: -0.12, echo: 0.25, reverb: 0.2 },
    },
    {
      name: "Vinyl",
      sound: "fx-vinyl-crackle",
      parts: ["0:C4:64", "0:C4:64", "0:C4:64"],
      mix: { level: 0.62 },
    },
  ],
  song: [
    ["C", 4, ["Kick"]],
    ["A", 8],
    ["B", 8],
    ["A", 8],
    ["B", 8],
    ["C", 4],
  ],
  mix: { glue: 0.4 },
};

const lofi: Starter = {
  name: "Lo-fi",
  bpm: 78,
  swing: 61,
  key: "C",
  scale: "Major",
  bars: 4,
  tracks: [
    {
      name: "Kick",
      sound: "kick-felt-thump",
      parts: [
        "X.......x.x..... X......x..x.....",
        "X..x....x.x..... X......x..x...x.",
        "X............... ................",
      ],
      mix: { level: 0.91 },
    },
    {
      name: "Snare",
      sound: "snare-brush-tap",
      parts: ["....X.......X...", "....X.......X... ....X..o....X.o.", ""],
      mix: { level: 0.68, reverb: 0.12 },
    },
    {
      name: "Rim",
      sound: "snare-side-stick",
      parts: ["", "..........x..... ......x.........", "....x.......x..."],
      mix: { level: 0.43, pan: -0.25, echo: 0.2 },
    },
    {
      name: "Hats",
      sound: "hat-dusty",
      parts: [
        "x.o.x.o.x.o.x.o.",
        "x.o.x.oox.o.x.o. x.oox.o.x.o.x?o.",
        "x...x...x...x...",
      ],
      mix: { level: 0.58, pan: 0.2, tone: -0.15 },
    },
    {
      name: "Bass",
      sound: "bass-flatwound",
      parts: [
        "0:F1:7 10:F1:3 13:C2:3 16:E1:7 26:E1:3 29:B1:3 32:D2:7 42:D2:3 45:A1:3 48:C2:7 58:G1:3 61:E1:3",
        "0:F1:5 6:A1:3 10:C2:5 16:E1:5 22:G1:3 26:B1:5 32:D2:5 38:F2:3 42:A1:5 48:C2:5 54:G1:3 58:C2:3 61:E1:3",
        "0:F1:14 16:E1:14 32:D2:14 48:C2:14",
      ],
      mix: { level: 0.78 },
    },
    {
      name: "Keys",
      sound: "keys-lofi-piano",
      parts: [
        "0:A3+C4+E4+G4:9 10:A3+C4+E4+G4:5:0.55 16:G3+B3+D4+E4:9 26:G3+B3+D4+E4:5:0.55 32:F3+A3+C4+E4:9 42:F3+A3+C4+E4:5:0.55 48:E3+G3+B3+D4:15",
        "0:A3+C4+E4+G4:6 6:A3+C4+E4+G4:4:0.5 13:G3+C4+E4:3:0.5 16:G3+B3+D4+E4:6 22:G3+B3+D4+E4:9:0.5 32:F3+A3+C4+E4:6 38:F3+A3+C4+E4:4:0.5 45:F3+A3+D4:3:0.5 48:E3+G3+B3+D4:15",
        "0:A3+C4+E4+G4:15 16:G3+B3+D4+E4:15 32:F3+A3+C4+E4:15 48:E3+G3+B3+D4:15",
      ],
      mix: { level: 0.45, tone: -0.15, reverb: 0.22 },
    },
    {
      name: "Vibes",
      sound: "keys-soft-vibes",
      parts: [
        "",
        "4:E5:3 7:G5:3 10:E5:6 20:D5:3 23:B4:6 36:C5:3 39:E5:3 42:A4:6 52:G4:3 55:B4:3 58:D5:6",
        "4:E5:3 7:G5:3 10:E5:6 36:C5:3 39:E5:3 42:A4:6",
      ],
      mix: { level: 0.42, echo: 0.35, reverb: 0.3 },
    },
    {
      name: "Vinyl",
      sound: "fx-vinyl-crackle",
      parts: ["0:C4:64", "0:C4:64", "0:C4:64"],
      mix: { level: 0.62 },
    },
  ],
  song: [
    ["C", 4, ["Kick"]],
    ["A", 8],
    ["B", 8],
    ["C", 4],
    ["A", 4],
    ["B", 8],
    ["C", 4, ["Kick", "Rim", "Hats"]],
  ],
  mix: { glue: 0.45, space: 0.5 },
};

const house: Starter = {
  name: "House",
  bpm: 124,
  swing: 54,
  key: "A",
  scale: "Minor",
  bars: 4,
  tracks: [
    {
      name: "Kick",
      sound: "kick-909-thump",
      parts: [
        "X...X...X...X...",
        "X...X...X...X... X...X...X...X... X...X...X...X... X...X...X...X.x.",
        "",
      ],
      mix: { level: 0.6 },
    },
    {
      name: "Clap",
      sound: "clap-909",
      parts: ["....X.......X...", "....X.......X... ....X.......X..o", ""],
      mix: { level: 0.65, reverb: 0.15 },
    },
    {
      name: "Hats",
      sound: "hat-909-closed",
      parts: ["xo.oxo.oxo.oxo.o", "xo.oxo.oxo.oxoxo", "x.o.x.o.x.o.x.o."],
      mix: { level: 0.52, pan: 0.12 },
    },
    {
      name: "Open hat",
      sound: "hat-909-open",
      parts: ["..X...X...X...X.", "..X...X...X...X.", ""],
      mix: { level: 0.63 },
    },
    {
      name: "Conga",
      sound: "perc-conga-high",
      parts: ["...x..x....x..?.", "...x..x.x..x..x.", "...x..x....x..?."],
      mix: { level: 0.34, pan: -0.35, reverb: 0.1 },
    },
    {
      name: "Bass",
      sound: "bass-fm-house",
      parts: [
        "2:A1:2 6:A1:2 10:A1:2 13:G1:1 14:A1:2 18:F1:2 22:F1:2 26:F1:2 29:E1:1 30:F1:2 34:C2:2 38:C2:2 42:C2:2 45:B1:1 46:C2:2 50:G1:2 54:G1:2 58:G1:2 61:G1:1 62:B1:2",
        "0:A1:1 3:A1:2 6:A1:2 10:C2:2 13:A1:1 14:G1:2 16:F1:1 19:F1:2 22:F1:2 26:A1:2 29:F1:1 30:E1:2 32:C2:1 35:C2:2 38:C2:2 42:E2:2 45:C2:1 46:B1:2 48:G1:1 51:G1:2 54:G1:2 58:B1:2 61:G1:1 62:G#1:2",
        "",
      ],
      mix: { level: 0.58, pump: 0.5 },
    },
    {
      name: "Organ",
      sound: "keys-house-organ",
      parts: [
        "0:A3+C4+E4+G4:2 3:A3+C4+E4+G4:2 6:A3+C4+E4+G4:3 16:A3+C4+E4+F4:2 19:A3+C4+E4+F4:2 22:A3+C4+E4+F4:3 32:G3+C4+E4+G4:2 35:G3+C4+E4+G4:2 38:G3+C4+E4+G4:3 48:G3+B3+D4+G4:2 51:G3+B3+D4+G4:2 54:G3+B3+D4+G4:3",
        "0:A3+C4+E4+G4:2 3:A3+C4+E4+G4:2 6:A3+C4+E4+G4:3 10:C4+E4+A4:2 13:C4+E4+G4:3 16:A3+C4+E4+F4:2 19:A3+C4+E4+F4:2 22:A3+C4+E4+F4:3 26:C4+F4+A4:2 32:G3+C4+E4+G4:2 35:G3+C4+E4+G4:2 38:G3+C4+E4+G4:3 42:C4+E4+G4:2 45:C4+E4+B4:3 48:G3+B3+D4+G4:2 51:G3+B3+D4+G4:2 54:G3+B3+D4+G4:3 58:B3+D4+G4:2 61:B3+D4+G#4:3",
        "0:A3+C4+E4+G4:2 3:A3+C4+E4+G4:2 6:A3+C4+E4+G4:3 16:A3+C4+E4+F4:2 19:A3+C4+E4+F4:2 22:A3+C4+E4+F4:3 32:G3+C4+E4+G4:2 35:G3+C4+E4+G4:2 38:G3+C4+E4+G4:3 48:G3+B3+D4+G4:2 51:G3+B3+D4+G4:2 54:G3+B3+D4+G4:3",
      ],
      mix: { level: 0.3, echo: 0.2, reverb: 0.18, pump: 0.35 },
    },
    {
      name: "Pad",
      sound: "keys-strings",
      parts: [
        "",
        "0:E4+A4+C5:16 16:F4+A4+C5:16 32:E4+G4+C5:16 48:D4+G4+B4:16",
        "0:E4+A4+C5:16 16:F4+A4+C5:16 32:E4+G4+C5:16 48:D4+G4+B4:16",
      ],
      mix: { level: 0.18, tone: -0.18, reverb: 0.3, pump: 0.7 },
    },
  ],
  song: [
    ["A", 4, ["Bass", "Organ", "Clap"]],
    ["A", 8, ["Organ"]],
    ["A", 8],
    ["C", 8, ["Hats"]],
    ["B", 16],
    ["C", 4],
    ["B", 8],
    ["A", 8, ["Organ", "Bass"]],
  ],
};

const phonk: Starter = {
  name: "Phonk",
  bpm: 132,
  swing: 50,
  key: "F#",
  scale: "Phrygian",
  bars: 4,
  tracks: [
    {
      name: "Kick",
      sound: "kick-memphis",
      parts: [
        "X..x..x...x..x..",
        "X..x..x...x..x.. X..x..x..xx..x..",
        "X...............",
      ],
      mix: { level: 0.42, drive: 0.2 },
    },
    {
      name: "Clap",
      sound: "clap-808",
      parts: ["....X.......X...", "....X.......X..x", ""],
      mix: { level: 0.51 },
    },
    {
      name: "Snare",
      sound: "snare-808",
      parts: ["", "....x.......x... ....x.......x.2.", ""],
      mix: { level: 0.51 },
    },
    {
      name: "Hats",
      sound: "hat-needle",
      parts: ["xoxoxoxoxoxoxoxo", "xxoxxxoxxxoxxx2x", "x.x.x.x.x.x.x.x."],
      mix: { level: 0.43, pan: 0.15 },
    },
    {
      name: "Open hat",
      sound: "hat-808-open",
      parts: ["..x...x...x...x.", "..x...x...x...x.", ""],
      mix: { level: 0.68, pan: -0.12 },
    },
    {
      name: "Cowbell",
      sound: "perc-808-cowbell",
      parts: [
        "0:F#4:2:1 3:F#4:2 6:A4:2:1 8:F#4:1 10:G4:2 13:F#4:2:1 16:F#4:2:1 19:F#4:2 22:C#5:2:1 24:B4:1 26:A4:2 29:G4:2:1 32:F#4:2:1 35:F#4:2 38:A4:2:1 40:F#4:1 42:G4:2 45:D4:2:1 48:C#4:2:1 51:C#4:2 54:E4:2:1 56:G4:1 58:F#4:2 61:E4:2:1",
        "0:F#4:2:1 3:F#4:2 6:A4:2:1 8:C#5:1 10:D5:2 13:C#5:2:1 16:F#4:2:1 19:F#4:2 22:E5:2:1 24:D5:1 26:C#5:2 29:B4:2:1 32:D5:2:1 35:D5:2 38:C#5:2:1 40:B4:1 42:A4:2 45:G4:2:1 48:G4:2:1 51:G4:2 54:F#4:2:1 56:E4:1 58:F#4:2 61:G4:2:1",
        "0:F#4:2:1 3:F#4:2 6:A4:2:1 8:F#4:1 10:G4:2 13:F#4:2:1 32:F#4:2:1 35:F#4:2 38:A4:2:1 40:F#4:1 42:G4:2 45:D4:2:1",
      ],
      mix: { level: 0.27, drive: 0.25, reverb: 0.15, echo: 0.12 },
    },
    {
      name: "808",
      sound: "bass-808-blown",
      parts: [
        "0:F#1:3:1 3:F#1:3 6:F#1:4 10:F#1:3 13:G1:3 16:F#1:3:1 19:F#1:3 22:F#1:4 26:E1:3 29:F#1:3 32:D2:3:1 35:D2:3 38:D2:4 42:D2:3 45:C#2:3 48:C#2:3:1 51:C#2:3 54:C#2:4 58:B1:3 61:G1:3",
        "0:F#1:3:1 3:F#1:3 6:F#1:4 10:F#1:3 13:G1:3 16:A1:3:1 19:A1:3 22:A1:4 26:G1:3 29:F#1:3 32:D2:3:1 35:D2:3 38:D2:4 42:D2:3 45:E2:3 48:C#2:3:1 51:C#2:3 54:C#2:4 58:B1:3 61:G1:3",
        "0:F#1:16:1 32:D2:16:1",
      ],
      mix: { level: 0.4, glide: 0.04 },
    },
    {
      name: "Choir",
      sound: "keys-choir",
      parts: [
        "",
        "0:F#3+A3+C#4:32 32:F#3+A3+D4:16 48:E3+G3+C#4:16",
        "0:F#3+A3+C#4:32 32:F#3+A3+D4:16 48:E3+G3+C#4:16",
      ],
      mix: { level: 0.18, reverb: 0.4, pump: 0.4 },
    },
  ],
  song: [
    ["C", 4],
    ["A", 8],
    ["B", 8],
    ["C", 4, ["Hats"]],
    ["A", 8],
    ["B", 8],
  ],
  mix: { glue: 0.5 },
};

const jersey: Starter = {
  name: "Jersey Club",
  bpm: 138,
  swing: 50,
  key: "E",
  scale: "Minor",
  bars: 4,
  tracks: [
    {
      name: "Kick",
      sound: "kick-808-punch",
      parts: [
        "X...X...X..X..X.",
        "X...X...X..X..X. X...X...X..X..X. X...X...X..X..X. X...X...X..X.xX.",
        "X...............",
      ],
      mix: { level: 0.5 },
    },
    {
      name: "Clap",
      sound: "clap-back-room",
      parts: ["....X.......X...", "....X.......X... ....X..x....X.x.", ""],
      mix: { level: 0.64, reverb: 0.1 },
    },
    {
      name: "Snare",
      sound: "snare-garage",
      parts: ["", "..........x..x.. .......x..x..x..", ""],
      mix: { level: 0.42, pan: 0.2 },
    },
    {
      name: "Hats",
      sound: "hat-trap-crisp",
      parts: ["x.x.x.x.x.x.x.x.", "x.xxx.x.x.xxx.x.", "x...x...x...x..."],
      mix: { level: 0.42, pan: 0.1 },
    },
    {
      name: "Crash",
      sound: "cymbal-noise-crash",
      parts: [
        "",
        "X............... ................ ................ ................",
        "X............... ................ ................ ................",
      ],
      mix: { level: 0.27, reverb: 0.2 },
    },
    {
      name: "808",
      sound: "bass-808-short",
      parts: [
        "0:E2:4:1 4:E2:4 8:E2:3 11:E2:3 14:G2:2 16:C2:4:1 20:C2:4 24:C2:3 27:C2:3 30:B1:2 32:A1:4:1 36:A1:4 40:A1:3 43:A1:3 46:B1:2 48:B1:4:1 52:B1:4 56:B1:3 59:B1:3 62:D2:2",
        "0:E2:4:1 4:E2:4 8:E2:3 11:G2:3 14:E2:2 16:C2:4:1 20:C2:4 24:C2:3 27:E2:3 30:C2:2 32:A1:4:1 36:A1:4 40:A1:3 43:C2:3 46:A1:2 48:B1:4:1 52:B1:4 56:B1:3 59:D2:3 62:F#2:2",
        "",
      ],
      mix: { level: 0.49 },
    },
    {
      name: "Saw",
      sound: "keys-supersaw",
      parts: [
        "0:E4+G4+B4+D5:3 6:E4+G4+B4+D5:3 11:E4+G4+B4+D5:3 16:E4+G4+C5:3 22:E4+G4+C5:3 27:E4+G4+C5:3 32:E4+G4+A4+C5:3 38:E4+G4+A4+C5:3 43:E4+G4+A4+C5:3 48:F#4+A4+B4+D5:3 54:F#4+A4+B4+D5:3 59:F#4+A4+B4+D5:4",
        "0:E4+G4+B4+D5:3 3:E4+G4+B4+D5:3 6:E4+G4+B4+E5:4 11:E4+G4+B4+D5:4 16:E4+G4+C5:3 19:E4+G4+C5:3 22:E4+G4+C5+E5:4 27:E4+G4+C5:4 32:E4+G4+A4+C5:3 35:E4+G4+A4+C5:3 38:E4+G4+A4+D5:4 43:E4+G4+A4+C5:4 48:F#4+A4+B4+D5:3 51:F#4+A4+B4+D5:3 54:F#4+A4+B4+E5:4 59:F#4+A4+B4+D5:5",
        "0:E4+G4+B4+D5:16 16:E4+G4+C5:16 32:E4+G4+A4+C5:16 48:F#4+A4+B4+D5:16",
      ],
      mix: { level: 0.29, tone: -0.12, reverb: 0.22, pump: 0.45 },
    },
    {
      name: "Vocal",
      sound: "keys-choir-ah",
      parts: [
        "0:B4:1 3:B4:1 6:D5:2 12:B4:1 14:G4:2 16:G4:1 19:G4:1 22:B4:2 28:A4:1 30:G4:2 32:E4:1 35:E4:1 38:G4:2 44:E4:1 46:D4:2 48:F#4:1 51:F#4:1 54:A4:2 60:B4:1 62:D5:2",
        "0:E5:1 2:E5:1 4:D5:1 6:B4:2 11:D5:1 14:B4:2 16:E5:1 18:E5:1 20:D5:1 22:G4:2 27:B4:1 30:G4:2 32:E5:1 34:E5:1 36:D5:1 38:C5:2 43:A4:1 46:G4:2 48:D5:1 50:D5:1 52:B4:1 54:A4:2 59:B4:1 62:D5:2",
        "",
      ],
      mix: { level: 0.44, echo: 0.25, reverb: 0.2 },
    },
  ],
  song: [
    ["C", 4, ["Kick"]],
    ["A", 8, ["Saw"]],
    ["B", 8],
    ["C", 4],
    ["A", 8],
    ["B", 8],
  ],
};

const garage: Starter = {
  name: "Garage",
  bpm: 132,
  swing: 62,
  key: "C",
  scale: "Minor",
  bars: 4,
  tracks: [
    {
      name: "Kick",
      sound: "kick-tight-oak",
      parts: [
        "X.........X..... X.....x...X.....",
        "X.........X..x.. X.....x...X.....",
        "X...............",
      ],
      mix: { level: 0.78 },
    },
    {
      name: "Snare",
      sound: "snare-909",
      parts: ["....X.......X...", "....X..o....X... ....X..o.o..X..o", ""],
      mix: { level: 0.65, reverb: 0.12 },
    },
    {
      name: "Hats",
      sound: "hat-909-closed",
      parts: ["..x..xx...x..xxo", "..x.oxx...x.oxx2", "..x...x...x...x."],
      mix: { level: 0.47, pan: 0.15 },
    },
    {
      name: "Open hat",
      sound: "hat-909-open",
      parts: ["......x......... ..............x.", "......x.......x.", ""],
      mix: { level: 0.61, pan: -0.1 },
    },
    {
      name: "Rim",
      sound: "perc-woodblock",
      parts: [
        "...x..........x. .......x..x.....",
        "...x...x......x. .......x..x..x..",
        "...x..........x. .......x..x.....",
      ],
      mix: { level: 0.34, pan: -0.35, echo: 0.2 },
    },
    {
      name: "Bass",
      sound: "bass-reese",
      parts: [
        "0:C2:3:1 6:C2:2 9:Eb2:2 14:C2:2 16:Ab1:3:1 22:Ab1:2 25:C2:2 30:Bb1:2 32:F1:3:1 38:F1:2 41:Ab1:2 46:F1:2 48:G1:3:1 54:G1:2 57:Bb1:2 62:B1:2",
        "0:C2:3:1 3:C2:1 6:C2:2 9:G2:2 11:Eb2:3 16:Ab1:3:1 19:Ab1:1 22:Ab1:2 25:Eb2:2 27:C2:3 32:F1:3:1 35:F1:1 38:F1:2 41:C2:2 43:Ab1:3 48:G1:3:1 51:G1:1 54:G1:2 57:D2:2 59:B1:3 62:G1:2",
        "0:C2:14 16:Ab1:14 32:F1:14 48:G1:14",
      ],
      mix: { level: 0.55, tone: -0.2, glide: 0.05 },
    },
    {
      name: "Keys",
      sound: "keys-electric-piano",
      parts: [
        "2:Eb4+G4+Bb4+D5:2 5:Eb4+G4+Bb4+D5:3 13:Eb4+G4+Bb4+D5:2 18:Eb4+G4+C5:2 21:Eb4+G4+C5:3 29:Eb4+G4+C5:2 34:Eb4+G4+Ab4+C5:2 37:Eb4+G4+Ab4+C5:3 45:Eb4+G4+Ab4+C5:2 50:D4+F4+B4:2 53:D4+F4+B4:3 61:D4+F4+B4:2",
        "2:Eb4+G4+Bb4+D5:2 5:Eb4+G4+Bb4+D5:3 9:G4+Bb4+Eb5:2 13:Eb4+G4+Bb4+D5:2 18:Eb4+G4+C5:2 21:Eb4+G4+C5:3 25:G4+C5+Eb5:2 29:Eb4+G4+C5:2 34:Eb4+G4+Ab4+C5:2 37:Eb4+G4+Ab4+C5:3 41:Ab4+C5+F5:2 45:Eb4+G4+Ab4+C5:2 50:D4+F4+B4:2 53:D4+F4+B4:3 57:F4+B4+D5:2 61:D4+F4+B4:2",
        "0:Eb4+G4+Bb4+D5:15 16:Eb4+G4+C5:15 32:Eb4+G4+Ab4+C5:15 48:D4+F4+B4:15",
      ],
      mix: { level: 0.39, echo: 0.2, reverb: 0.2, pump: 0.2 },
    },
    {
      name: "Pluck",
      sound: "keys-glass-pluck",
      parts: [
        "",
        "0:G5:2 3:Eb5:2 6:D5:3 11:C5:3 19:Eb5:2 22:C5:3 27:G4:3 32:Ab5:2 35:G5:2 38:Eb5:3 43:C5:3 51:D5:2 54:B4:3 59:G4:3",
        "0:G5:2 3:Eb5:2 6:D5:3 11:C5:3 32:Ab5:2 35:G5:2 38:Eb5:3 43:C5:3",
      ],
      mix: { level: 0.49, echo: 0.4, reverb: 0.25 },
    },
  ],
  song: [
    ["C", 4, ["Kick"]],
    ["A", 8],
    ["B", 8],
    ["C", 8, ["Hats", "Rim"]],
    ["A", 8],
    ["B", 8],
  ],
};

const blank: Starter = {
  name: "Start from scratch",
  bpm: 120,
  swing: 50,
  key: "C",
  scale: "Minor",
  bars: 1,
  isBlank: true,
  tracks: [
    { name: "Kick", sound: "kick-909-thump", parts: [""] },
    { name: "Snare", sound: "snare-909", parts: [""] },
    { name: "Clap", sound: "clap-808", parts: [""] },
    { name: "Hats", sound: "hat-909-closed", parts: [""] },
    { name: "Open hat", sound: "hat-909-open", parts: [""] },
    { name: "808", sound: "bass-808-clean", parts: [""] },
    { name: "Keys", sound: "keys-electric-piano", parts: [""] },
  ],
  song: [["A", 4]],
};

export const STARTERS: Starter[] = [
  trap,
  boomBap,
  house,
  drill,
  lofi,
  garage,
  phonk,
  jersey,
  blank,
];
