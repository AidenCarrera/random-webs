import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { Engine, type Report } from "../../src/app/beat-maker/engine/engine";
import {
  applySwing,
  STEPS_PER_BAR,
} from "../../src/app/beat-maker/engine/timing";
import type {
  Beat,
  Note,
  Pattern,
  Track,
} from "../../src/app/beat-maker/lib/beat";
import { findAttacks, guessSteps } from "../../src/app/beat-maker/lib/chops";
import { rollClip } from "../../src/app/beat-maker/lib/dice";
import {
  addTrack,
  createNote,
  createSection,
  duplicateTrack,
  moveSection,
  removePattern,
  removeTrack,
  setBars,
  setKey,
  setStep,
  toggleSwap,
} from "../../src/app/beat-maker/lib/edits";
import { parseHits, parseNotes } from "../../src/app/beat-maker/lib/notation";
import { renderBeat } from "../../src/app/beat-maker/lib/render";
import {
  getChord,
  getNoteName,
  getScalePitch,
  isInScale,
  parseNote,
} from "../../src/app/beat-maker/lib/scales";
import {
  BUILT_IN,
  CATEGORIES,
  getSound,
  type Sound,
} from "../../src/app/beat-maker/lib/sounds";
import { createStarter, STARTERS } from "../../src/app/beat-maker/lib/starters";
import { createTrack } from "../../src/app/beat-maker/lib/tracks";
import { guessCategory } from "../../src/app/beat-maker/lib/uploads";
import { encodeWav } from "../../src/app/beat-maker/lib/wav";

import { seedRandom } from "./seeded-random";

const SAMPLE_RATE = 48000;
const TICK: Sound = { id: "tick", name: "Tick", category: "perc" };

/** At 150 BPM, a step is exactly 4800 frames. */
const BPM = 150;
const STEP = 4800;

function createBeat(notes: Note[], changes: Partial<Beat> = {}): Beat {
  return {
    ...createStarter(STARTERS.at(-1)!),
    bpm: BPM,
    swing: 50,
    tracks: [createTrack(TICK, "a", "red", { level: 1 })],
    patterns: [{ id: "p", bars: 1, clips: { a: notes } }],
    song: [],
    glue: 0,
    level: 1,
    pumpFrom: "",
    ...changes,
  };
}

const PLAY = {
  type: "play",
  target: { scene: { pattern: "p", swaps: {} } },
} as const;

/** One loud frame, so a hit can be told apart from everything around it. */
const createTick = () => {
  const data = new Float32Array(100);
  data[0] = 0.5;
  return { channels: [data], root: 60 };
};

function createEngine(beat: Beat, onReport?: (report: Report) => void) {
  const engine = new Engine(beat, SAMPLE_RATE, onReport);
  for (const { sound } of beat.tracks) {
    engine.receive({ type: "load", id: sound, sample: createTick() });
  }
  return engine;
}

/** The frames where something is heard over the next steps. */
function listen(engine: Engine, steps: number, from = 0) {
  const left = new Float32Array(steps * STEP);
  engine.render(left, new Float32Array(left.length));
  const frames: number[] = [];
  left.forEach((value, frame) => {
    if (Math.abs(value) > 0.01) frames.push(from + frame);
  });
  return frames;
}

const every = (count: number, steps: number) =>
  Array.from({ length: count }, (_, index) => index * steps * STEP);

describe("timing", () => {
  it("puts every hit on its exact frame, over a hundred bars", () => {
    const beat = createBeat(parseHits("X...", 1));
    const engine = createEngine(beat);
    engine.receive(PLAY);
    expect(listen(engine, 100 * STEPS_PER_BAR)).toEqual(every(400, 4));
  });

  it("neither drops nor doubles a hit while the tempo changes", () => {
    const beat = createBeat(parseHits("X", 1));
    const engine = createEngine(beat);
    engine.receive(PLAY);
    let hits = 0;
    let step = 0;
    let frames = 0;
    for (let bpm = 80; bpm < 200; bpm += 0.5) {
      engine.receive({ type: "update", changes: { bpm } });
      const left = new Float32Array(1000 + bpm);
      engine.render(left, new Float32Array(left.length));
      hits += left.filter((value) => Math.abs(value) > 0.01).length;
      frames = Math.floor(left.length);
      step += (frames * bpm * 4) / 60 / SAMPLE_RATE;
    }
    expect(hits).toBe(Math.ceil(step));
  });

  it("swings every second step, and leaves the beat alone", () => {
    expect(applySwing(4, 66)).toBe(4);
    expect(applySwing(5, 66)).toBeCloseTo(5.32);
    expect(applySwing(5, 50)).toBe(5);
    const beat = createBeat(parseHits("XX..", 1), { swing: 60 });
    const engine = createEngine(beat);
    engine.receive(PLAY);
    expect(listen(engine, 4)).toEqual([0, 1.2 * STEP]);
  });

  it("spreads a roll evenly over its step", () => {
    const engine = createEngine(createBeat(parseHits("4...............", 1)));
    engine.receive(PLAY);
    expect(listen(engine, 2)).toEqual([0, 1200, 2400, 3600]);
  });

  it("changes patterns on the bar line, not before", () => {
    const beat = createBeat(parseHits("X...", 1), {
      patterns: [
        { id: "p", bars: 1, clips: { a: parseHits("X...", 1) } },
        { id: "q", bars: 1, clips: { a: parseHits("..X.", 1) } },
      ],
    });
    const engine = createEngine(beat);
    engine.receive(PLAY);
    listen(engine, 6);
    engine.receive({
      type: "launch",
      target: { scene: { pattern: "q", swaps: {} } },
    });
    expect(listen(engine, 14, 6 * STEP)).toEqual(
      [8, 12, 18].map((step) => step * STEP),
    );
  });

  it("falls back to the first pattern when its own is gone", () => {
    const patterns: Pattern[] = [
      { id: "p", bars: 1, clips: { a: parseHits("X...", 1) } },
      { id: "q", bars: 1, clips: {} },
    ];
    const engine = createEngine(createBeat([], { patterns }));
    engine.receive({
      type: "play",
      target: { scene: { pattern: "q", swaps: {} } },
    });
    expect(listen(engine, 6)).toEqual([]);
    engine.receive({ type: "update", changes: { patterns: [patterns[0]] } });
    expect(listen(engine, 10, 6 * STEP)).toEqual(
      [8, 12].map((step) => step * STEP),
    );
  });

  it("plays the song in order, and leaves out what sits out", () => {
    const quiet = { ...createSection("p", 1), swaps: { a: null } };
    const beat = createBeat(parseHits("X...............", 1), {
      song: [createSection("p", 2), quiet],
    });
    const engine = createEngine(beat);
    engine.receive({ type: "play", target: { section: 0 } });
    // Two bars, one bar of silence, and around again.
    expect(listen(engine, 4 * STEPS_PER_BAR)).toEqual(
      [0, 16, 48].map((step) => step * STEP),
    );
  });

  it("clicks once on every beat", () => {
    const engine = createEngine(createBeat([], { bpm: 143 }));
    engine.receive({ type: "metronome", isOn: true });
    engine.receive(PLAY);
    const left = new Float32Array(SAMPLE_RATE * 20);
    engine.render(left, new Float32Array(left.length));
    const beat = (SAMPLE_RATE * 60) / 143;
    for (let count = 0; count < 47; count++) {
      const start = Math.round(count * beat);
      const click = left.slice(start, start + 1000);
      expect(Math.max(...click)).toBeGreaterThan(0.3);
      expect(Math.max(...left.slice(start + 4000, start + 5000))).toBe(0);
    }
  });

  it("plays a note with a chance only some of the time", () => {
    const engine = createEngine(createBeat(parseHits("?...", 1)));
    engine.receive(PLAY);
    const { length } = listen(engine, 50 * STEPS_PER_BAR);
    expect(length).toBeGreaterThan(60);
    expect(length).toBeLessThan(140);
  });
});

describe("sound", () => {
  const createTone = (seconds: number) => ({
    channels: [
      Float32Array.from({ length: seconds * SAMPLE_RATE }, (_, i) =>
        Math.sin((i * 2 * Math.PI * 100) / SAMPLE_RATE),
      ),
    ],
    root: 60,
  });

  function countWaves(left: Float32Array) {
    return left.filter((value, i) => value > 0 && left[i - 1] <= 0).length;
  }

  function play(notes: Note[], track: Partial<Track>, seconds: number) {
    const engine = new Engine(
      createBeat(notes, {
        tracks: [createTrack(TICK, "a", "red", { level: 0.4, ...track })],
      }),
      SAMPLE_RATE,
    );
    engine.receive({ type: "load", id: "tick", sample: createTone(4) });
    engine.receive(PLAY);
    const left = new Float32Array(seconds * SAMPLE_RATE);
    engine.render(left, new Float32Array(left.length));
    return left;
  }

  it("plays an octave up at twice the speed", () => {
    const left = play([createNote(0, { pitch: 72, length: 16 })], {}, 1);
    expect(countWaves(left)).toBeCloseTo(200, -1);
  });

  it("slides between overlapping notes instead of starting over", () => {
    const notes = [
      createNote(0, { length: 6 }),
      createNote(5, { length: 11, pitch: 72 }),
    ];
    const track = { isMono: true, isGated: true, glide: 0.05 };
    const left = play(notes, track, 1);
    expect(countWaves(left.slice(0, 24000))).toBeCloseTo(50, -0.5);
    expect(countWaves(left.slice(30000, 42000))).toBeCloseTo(50, -0.5);
  });

  it("goes quiet once a gated note is over", () => {
    const left = play([createNote(0, { length: 2 })], { isGated: true }, 1);
    expect(Math.max(...left.slice(0, 9000))).toBeGreaterThan(0.2);
    expect(Math.max(...left.slice(14000))).toBe(0);
  });

  it("lets tracks in the same group cut each other off", () => {
    const [open, closed] = ["a", "b"].map((id) =>
      createTrack({ ...TICK, id }, id, "red", { choke: 1, level: 0.4 }),
    );
    const beat = createBeat([], {
      tracks: [open, closed],
      patterns: [
        {
          id: "p",
          bars: 1,
          clips: { a: [createNote(0)], b: [createNote(4)] },
        },
      ],
    });
    const engine = new Engine(beat, SAMPLE_RATE);
    engine.receive({ type: "load", id: "a", sample: createTone(4) });
    engine.receive({ type: "load", id: "b", sample: createTick() });
    engine.receive(PLAY);
    const left = new Float32Array(8 * STEP);
    engine.render(left, new Float32Array(left.length));
    expect(Math.max(...left.slice(0, 4 * STEP))).toBeGreaterThan(0.2);
    expect(Math.max(...left.slice(5 * STEP))).toBe(0);
  });

  it("stays sound with trims, chops, and turns that leave nothing", () => {
    const notes = Array.from({ length: 16 }, (_, at) =>
      createNote(at, { pitch: 60 + (at % 5), length: 1.5 }),
    );
    const loop = { ...createTone(1), isLoop: true };
    for (const end of [0.02, 0.3, 1]) {
      for (const isReversed of [true, false]) {
        const chops = [0, 0.1, 0.5, 0.9];
        const track = { end, chops, isMono: true, glide: 0.1, hold: 0.5 };
        const beat = createBeat(notes, {
          tracks: [createTrack(TICK, "a", "red", track)],
        });
        const engine = new Engine(beat, SAMPLE_RATE);
        engine.receive({ type: "load", id: "tick", sample: loop });
        engine.receive(PLAY);
        listen(engine, 7);
        // Turning around in the middle of a slide used to end in silence.
        const tracks = [{ ...beat.tracks[0], isReversed, chops: [] }];
        engine.receive({ type: "update", changes: { tracks } });
        const left = new Float32Array(16 * STEP);
        engine.render(left, new Float32Array(left.length));
        expect(left.every((value) => Math.abs(value) < 0.95)).toBe(true);
        expect(left.some((value) => value !== 0)).toBe(true);
      }
    }
  });

  it("never clips, however loud everything gets", () => {
    const left = play(
      parseHits("X", 1).map((note) => ({ ...note, length: 16 })),
      { level: 1.25, drive: 1, isMono: false, echo: 1, reverb: 1 },
      2,
    );
    const peak = left.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
    expect(peak).toBeGreaterThan(0.8);
    expect(peak).toBeLessThanOrEqual(0.95);
  });

  it("recovers from every effect pad", () => {
    const engine = createEngine(createBeat(parseHits("X...", 1)));
    engine.receive(PLAY);
    for (const name of [
      "Loop 1/16",
      "Tape stop",
      "Reverse",
      "Crush",
    ] as const) {
      engine.receive({ type: "punch", name, isHeld: true });
      listen(engine, 7);
      engine.receive({ type: "punch", name, isHeld: false });
      listen(engine, 9);
    }
    expect(listen(engine, 16)).toEqual(every(4, 4));
  });
});

describe("editing", () => {
  it("sets steps once, and clears notes that sit a little off", () => {
    const notes = setStep([], 3, true);
    expect(setStep(notes, 3, true)).toBe(notes);
    expect(setStep([createNote(3.2)], 3, false)).toEqual([]);
  });

  it("repeats a pattern when it grows, and keeps the rest when it shrinks", () => {
    const pattern = { id: "p", bars: 1, clips: { a: [createNote(2)] } };
    const longer = setBars(pattern, 4);
    expect(longer.clips.a.map(({ at }) => at)).toEqual([2, 18, 34, 50]);
    expect(setBars(longer, 1).clips.a).toHaveLength(4);
    expect(setBars(setBars(longer, 1), 2).clips.a).toHaveLength(2);
  });

  it("leaves nothing behind when tracks and patterns go", () => {
    const beat = createBeat([createNote(0)], {
      patterns: [
        { id: "p", bars: 1, clips: { a: [createNote(0)] } },
        { id: "q", bars: 1, clips: {} },
      ],
      song: [
        createSection("p", 4),
        { ...createSection("q", 4), swaps: { a: "p" } },
      ],
    });
    const two = duplicateTrack(beat, "a", "b");
    expect(two.patterns[0].clips.b).toHaveLength(1);
    const one = removeTrack(two, "a");
    expect(one.patterns[0].clips).not.toHaveProperty("a");
    expect(one.song[1].swaps).toEqual({});

    const { song } = removePattern(beat, "p");
    expect(song.map(({ pattern, swaps }) => [pattern, swaps])).toEqual([
      ["q", {}],
    ]);
  });

  it("moves bass and keys along with the key, and drums not", () => {
    const beat = createBeat([], {
      key: 0,
      patterns: [
        {
          id: "p",
          bars: 1,
          clips: {
            bass: [createNote(0, { pitch: 36 })],
            kick: [createNote(0)],
          },
        },
      ],
    });
    const { clips } = setKey(beat, 9, ["bass"]).patterns[0];
    // Down to the nearest A, not all the way up.
    expect(clips.bass[0].pitch).toBe(33);
    expect(clips.kick[0].pitch).toBe(60);
  });

  it("takes tracks out of a section and back in", () => {
    const section = createSection("p", 4);
    const without = toggleSwap(section, "a");
    expect(without.swaps).toEqual({ a: null });
    expect(toggleSwap(without, "a").swaps).toEqual({});
  });

  it("moves sections", () => {
    const song = ["1", "2", "3"].map((id) => ({
      ...createSection("p", 1),
      id,
    }));
    const moved = moveSection(createBeat([], { song }), "1", 2);
    expect(moved.song.map(({ id }) => id)).toEqual(["2", "3", "1"]);
  });
});

describe("music", () => {
  const minor = { key: 9, scale: "Minor" } as const;

  it("names and reads notes", () => {
    for (const name of ["C4", "F#2", "A#1"]) {
      expect(getNoteName(parseNote(name))).toBe(name);
    }
    expect(parseNote("Bb3")).toBe(58);
  });

  it("finds its way around a scale", () => {
    const degrees = [-1, 0, 1, 2, 7].map((degree) =>
      getNoteName(getScalePitch(degree, minor, 60)),
    );
    expect(degrees).toEqual(["G3", "A3", "B3", "C4", "A4"]);
    expect(getChord(parseNote("A3"), 4, minor).map(getNoteName)).toEqual([
      "A3",
      "C4",
      "E4",
      "G4",
    ]);
  });

  it("reads parts", () => {
    expect(parseHits("X.o.", 1)).toHaveLength(8);
    expect(parseHits("3...............", 1)[0]).toMatchObject({ roll: 3 });
    expect(parseNotes("4:C3+G3:2")).toMatchObject([
      { at: 4, pitch: 48, length: 2 },
      { at: 4, pitch: 55, length: 2 },
    ]);
  });

  it("rolls parts that fit the pattern and the key", () => {
    seedRandom(8);
    const beat = createStarter(STARTERS[0]);
    for (const sound of BUILT_IN) {
      const track = createTrack(sound, "a", "red");
      for (const bars of [1, 2, 4]) {
        const notes = rollClip({ beat, track, sound, bars });
        expect(notes.length).toBeGreaterThan(0);
        for (const { at, pitch } of notes) {
          expect(at).toBeLessThan(bars * STEPS_PER_BAR);
          const isTuned =
            sound.category === "bass" || sound.category === "keys";
          expect(!isTuned || isInScale(pitch, beat)).toBe(true);
        }
      }
    }
  });

  it("cuts a loop where the hits are", () => {
    const data = new Float32Array(SAMPLE_RATE * 2);
    for (const second of [0, 0.5, 1.25]) {
      for (let i = 0; i < 4000; i++) {
        data[second * SAMPLE_RATE + i] = Math.sin(i / 5) * Math.exp(-i / 900);
      }
    }
    const attacks = findAttacks({ channels: [data], root: 60 }, SAMPLE_RATE);
    expect(attacks).toHaveLength(3);
    expect(attacks[1]).toBeCloseTo(0.25, 1);
    expect(attacks[2]).toBeCloseTo(0.625, 1);
    // Two bars at 120 BPM are four seconds.
    expect(guessSteps(4.1, 120)).toBe(32);
  });
});

describe("sounds", () => {
  it("has a file and a license for every sound, and no leftovers", () => {
    const files = readdirSync("public/beat-maker");
    const licenses = readFileSync("public/beat-maker/LICENSES.md", "utf8");
    for (const { id, category } of BUILT_IN) {
      expect(files).toContain(`${id}.flac`);
      expect(licenses).toContain(`\`${id}\``);
      expect(CATEGORIES).toHaveProperty(category);
    }
    expect(files).toHaveLength(BUILT_IN.length + 1);
  });

  it("starts every style with sounds that exist", () => {
    for (const starter of STARTERS) {
      const beat = createStarter(starter);
      for (const { sound } of beat.tracks)
        expect(getSound(sound)).toBeDefined();
      for (const { pattern } of beat.song) {
        expect(beat.patterns.some(({ id }) => id === pattern)).toBe(true);
      }
    }
  });

  it("guesses what a file is from its name", () => {
    expect(guessCategory("BD deep 01")).toBe("kick");
    expect(guessCategory("OpenHat2")).toBe("hat");
    expect(guessCategory("Vinyl Kick 3")).toBe("kick");
    expect(guessCategory("OH bright")).toBe("hat");
    expect(guessCategory("whatever")).toBe("perc");
  });
});

describe("export", () => {
  it("renders the length it was asked for, plus the tail", async () => {
    const beat = createBeat(parseHits("X...", 1));
    const { left } = await renderBeat({
      beat: addTrack(beat, createTrack(TICK, "b", "red")),
      samples: new Map([["tick", createTick()]]),
      sampleRate: SAMPLE_RATE,
      target: PLAY.target,
      bars: 2,
    });
    expect(left.length).toBe(32 * STEP + 2.5 * SAMPLE_RATE);
    expect(left.findLastIndex((value) => Math.abs(value) > 0.1)).toBe(
      28 * STEP,
    );
  });

  it("writes a WAV file that players understand", async () => {
    const wav = encodeWav(new Float32Array(10), new Float32Array(10), 48000);
    const view = new DataView(await wav.arrayBuffer());
    expect(wav.size).toBe(84);
    expect(view.getUint32(24, true)).toBe(48000);
    expect(view.getUint32(40, true)).toBe(40);
  });
});
