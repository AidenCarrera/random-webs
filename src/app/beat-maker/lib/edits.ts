import { getClipPattern, STEPS_PER_BAR } from "../engine/timing.ts";
import type { Beat, Note, Pattern, Scene, Section, Track } from "./beat.ts";
import { getScalePitch, type Tonality } from "./scales.ts";
import { isPitched, type Sound } from "./sounds.ts";

/** One for each pad. */
export const MAX_TRACKS = 16;
export const MAX_PATTERNS = 8;
export const BAR_COUNTS = [1, 2, 4];
const LETTERS = "ABCDEFGH";

/** Not randomUUID, which plain http pages like a local phone test don't have. */
export function createId() {
  return Math.random().toString(36).slice(2, 10);
}

export function createNote(at: number, note: Partial<Note> = {}): Note {
  return {
    id: createId(),
    at,
    length: 1,
    pitch: 60,
    velocity: 0.8,
    chance: 1,
    roll: 1,
    ...note,
  };
}

/** The key of the beat, in the range where a sound was made to be played. */
export function getHomePitch(sound: Sound, tonality: Tonality) {
  return isPitched(sound) ? getScalePitch(0, tonality, sound.note ?? 60) : 60;
}

/** Carries on like the note before. */
export function getNewNote(
  notes: Note[],
  sound: Sound,
  tonality: Tonality,
): Partial<Note> {
  const last = notes.at(-1);
  if (last) return { pitch: last.pitch, length: last.length };
  return {
    pitch: getHomePitch(sound, tonality),
    length: sound.isLoop ? STEPS_PER_BAR : 1,
  };
}

export function createSection(pattern: string, bars: number): Section {
  return { id: createId(), pattern, bars, swaps: {} };
}

export function getPatternName(beat: Beat, patternId: string) {
  return LETTERS[beat.patterns.findIndex(({ id }) => id === patternId)] ?? "";
}

export function getPattern(beat: Beat, patternId: string) {
  return beat.patterns.find(({ id }) => id === patternId) ?? beat.patterns[0];
}

/** What a track plays in a scene. */
export function getClip(beat: Beat, scene: Scene, trackId: string) {
  const patternId = getClipPattern(scene, trackId);
  const pattern = beat.patterns.find(({ id }) => id === patternId);
  const notes = pattern?.clips[trackId] ?? [];
  return pattern ? { pattern, notes } : null;
}

const replaceById = <T extends { id: string }>(
  items: T[],
  id: string,
  change: (item: T) => T,
) => items.map((item) => (item.id === id ? change(item) : item));

const move = <T extends { id: string }>(items: T[], id: string, to: number) => {
  const item = items.find((other) => other.id === id);
  if (!item) return items;
  return items.filter((other) => other !== item).toSpliced(to, 0, item);
};

const omit = <T>(record: Record<string, T>, key: string) =>
  Object.fromEntries(Object.entries(record).filter(([name]) => name !== key));

export function changeTrack(
  beat: Beat,
  id: string,
  changes: Partial<Track>,
): Beat {
  return {
    ...beat,
    tracks: replaceById(beat.tracks, id, (track) => ({ ...track, ...changes })),
  };
}

export function changePattern(
  beat: Beat,
  id: string,
  change: (pattern: Pattern) => Pattern,
): Beat {
  return { ...beat, patterns: replaceById(beat.patterns, id, change) };
}

export function changeClip(
  beat: Beat,
  patternId: string,
  trackId: string,
  change: (notes: Note[]) => Note[],
): Beat {
  return changePattern(beat, patternId, (pattern) => ({
    ...pattern,
    clips: {
      ...pattern.clips,
      [trackId]: change(pattern.clips[trackId] ?? []),
    },
  }));
}

/** The notes that belong to a step, even when they sit a little off it. */
export function getStepNotes(notes: Note[], step: number) {
  return notes.filter((note) => Math.round(note.at) === step);
}

export function setStep(
  notes: Note[],
  step: number,
  isOn: boolean,
  note?: Partial<Note>,
) {
  const inStep = getStepNotes(notes, step);
  if (!isOn) {
    return inStep.length > 0
      ? notes.filter((other) => !inStep.includes(other))
      : notes;
  }
  return inStep.length > 0 ? notes : [...notes, createNote(step, note)];
}

/** Longer patterns start out repeating what is there. */
export function setBars(pattern: Pattern, bars: number): Pattern {
  const steps = pattern.bars * STEPS_PER_BAR;
  const clips = Object.fromEntries(
    Object.entries(pattern.clips).map(([trackId, notes]) => {
      const kept = notes.filter(({ at }) => at < steps);
      const copies = Array.from({ length: bars / pattern.bars }, (_, repeat) =>
        kept.map((note) =>
          repeat === 0
            ? note
            : { ...note, id: createId(), at: note.at + repeat * steps },
        ),
      );
      // Shorter ones keep the rest, in case they grow back.
      return [trackId, bars > pattern.bars ? copies.flat() : notes];
    }),
  );
  return { ...pattern, bars, clips };
}

/** Changes the key, and moves the notes of all pitched tracks along with it. */
export function setKey(beat: Beat, key: number, pitchedIds: string[]): Beat {
  const semitones = ((((key - beat.key + 6) % 12) + 12) % 12) - 6;
  return {
    ...beat,
    key,
    patterns: beat.patterns.map((pattern) => ({
      ...pattern,
      clips: Object.fromEntries(
        Object.entries(pattern.clips).map(([id, notes]) => [
          id,
          pitchedIds.includes(id)
            ? notes.map((note) => ({ ...note, pitch: note.pitch + semitones }))
            : notes,
        ]),
      ),
    })),
  };
}

export function addTrack(beat: Beat, track: Track): Beat {
  return { ...beat, tracks: [...beat.tracks, track] };
}

export function duplicateTrack(beat: Beat, id: string, copyId: string): Beat {
  const index = beat.tracks.findIndex((track) => track.id === id);
  const copy = { ...beat.tracks[index], id: copyId };
  return {
    ...beat,
    tracks: beat.tracks.toSpliced(index + 1, 0, copy),
    patterns: beat.patterns.map((pattern) => ({
      ...pattern,
      clips: { ...pattern.clips, [copyId]: pattern.clips[id] ?? [] },
    })),
  };
}

export function removeTrack(beat: Beat, id: string): Beat {
  return {
    ...beat,
    tracks: beat.tracks.filter((track) => track.id !== id),
    patterns: beat.patterns.map((pattern) => ({
      ...pattern,
      clips: omit(pattern.clips, id),
    })),
    song: beat.song.map((section) => ({
      ...section,
      swaps: omit(section.swaps, id),
    })),
  };
}

export function moveTrack(beat: Beat, id: string, to: number): Beat {
  return { ...beat, tracks: move(beat.tracks, id, to) };
}

export function addPattern(beat: Beat, pattern: Pattern): Beat {
  return { ...beat, patterns: [...beat.patterns, pattern] };
}

export function removePattern(beat: Beat, id: string): Beat {
  return {
    ...beat,
    patterns: beat.patterns.filter((pattern) => pattern.id !== id),
    song: beat.song
      .filter((section) => section.pattern !== id)
      .map((section) => ({
        ...section,
        swaps: Object.fromEntries(
          Object.entries(section.swaps).filter(([, swap]) => swap !== id),
        ),
      })),
  };
}

export function addSection(beat: Beat, section: Section): Beat {
  return { ...beat, song: [...beat.song, section] };
}

export function changeSection(
  beat: Beat,
  id: string,
  changes: Partial<Section>,
): Beat {
  return {
    ...beat,
    song: replaceById(beat.song, id, (section) => ({ ...section, ...changes })),
  };
}

export function removeSection(beat: Beat, id: string): Beat {
  return { ...beat, song: beat.song.filter((section) => section.id !== id) };
}

export function moveSection(beat: Beat, id: string, to: number): Beat {
  return { ...beat, song: move(beat.song, id, to) };
}

/** Turns a track on or off in a scene. */
export function toggleSwap<T extends Scene>(scene: T, trackId: string): T {
  const isOn = getClipPattern(scene, trackId) !== null;
  return {
    ...scene,
    swaps: isOn
      ? { ...scene.swaps, [trackId]: null }
      : omit(scene.swaps, trackId),
  };
}
