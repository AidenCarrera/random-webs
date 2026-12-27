import { useRef, useState } from "react";

import type { Note, Track } from "../lib/beat.ts";
import { changeClip, createId, createNote } from "../lib/edits.ts";
import { getChord } from "../lib/scales.ts";
import { isPitched } from "../lib/sounds.ts";
import { useStudio } from "./use-studio.tsx";

const PREVIEW_MS = 220;
const SHORTEST = 0.25;

type Point = { x: number; y: number };
export type Box = { from: Point; to: Point };

type Gesture = {
  mode: "move" | "resize" | "select";
  /** Keeps a whole drag together as one edit. */
  group: string;
  start: Point;
  /** The notes as they were when it started. */
  notes: Map<string, Note>;
  grabbed?: string;
  hasMoved: boolean;
};

type NoteGestureOptions = {
  track: Track;
  /** From the top row down. */
  pitches: number[];
  steps: number;
  /** The grid notes stick to, in steps. */
  snap: number;
  chordSize: number;
};

/**
 * Click to add a note or take it away, drag to move, and drag its end to
 * stretch it. Points count steps across and rows down.
 */
export function useNoteGesture(options: NoteGestureOptions) {
  const { track, pitches, steps, snap, chordSize } = options;
  const { beat, edit, getSoundOf, pattern, player } = useStudio();
  const [selected, setSelected] = useState<string[]>([]);
  const [box, setBox] = useState<Box | null>(null);
  const gesture = useRef<Gesture>(null);
  const lastLength = useRef(isPitched(getSoundOf(track)) ? 2 : 1);
  const clip = pattern.clips[track.id] ?? [];

  const change = (update: (notes: Note[]) => Note[], group?: string) =>
    edit((old) => changeClip(old, pattern.id, track.id, update), group);

  const preview = (pitch: number, velocity = 0.8) => {
    player.press(track.id, pitch, velocity);
    setTimeout(() => player.release(track.id, pitch), PREVIEW_MS);
  };

  const toPoint = (event: React.MouseEvent<HTMLElement>): Point => {
    const { left, top, width, height } =
      event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - left) / width) * steps,
      y: ((event.clientY - top) / height) * pitches.length,
    };
  };

  const snapTo = (value: number, round = Math.round) =>
    round(value / snap + (round === Math.floor ? 1e-6 : 0)) * snap;

  const add = ({ x, y }: Point) => {
    const root = pitches[Math.floor(y)];
    if (root === undefined || x >= steps) return [];
    const chord = chordSize > 1 ? getChord(root, chordSize, beat) : [root];
    const at = snapTo(x, Math.floor);
    const added = chord.map((pitch) =>
      createNote(at, { pitch, length: Math.max(snap, lastLength.current) }),
    );
    change((notes) => [...notes, ...added], `add ${added[0].id}`);
    for (const pitch of chord) preview(pitch, 0.8 / Math.sqrt(chord.length));
    return added;
  };

  const move = (base: Map<string, Note>, x: number, rows: number) =>
    [...base.values()].map((note) => {
      const row = pitches.indexOf(note.pitch) + rows;
      const last = pitches.length - 1;
      return {
        ...note,
        at: Math.min(steps - SHORTEST, Math.max(0, note.at + x)),
        pitch: pitches[Math.min(last, Math.max(0, row))],
      };
    });

  const replace = (changed: Note[], group: string) => {
    const byId = new Map(changed.map((note) => [note.id, note]));
    change((notes) => notes.map((note) => byId.get(note.id) ?? note), group);
  };

  const pick = (ids: string[]) =>
    new Map(
      clip.filter(({ id }) => ids.includes(id)).map((note) => [note.id, note]),
    );

  return {
    selected,
    box,
    clear: () => setSelected([]),

    handlers: {
      onPointerDown(event: React.PointerEvent<HTMLElement>) {
        if (event.button !== 0) return;
        const target = event.target as HTMLElement;
        const id = target.closest<HTMLElement>("[data-note]")?.dataset.note;
        // An empty spot under a finger might be the start of a scroll.
        if (!id && event.pointerType === "touch") return;
        event.currentTarget.setPointerCapture(event.pointerId);
        const start = toPoint(event);
        const base = { group: createId(), start, hasMoved: false };

        if (id) {
          const ids = selected.includes(id) ? selected : [id];
          const mode = target.dataset.edge === undefined ? "move" : "resize";
          setSelected(ids);
          gesture.current = { ...base, mode, notes: pick(ids), grabbed: id };
        } else if (event.shiftKey) {
          gesture.current = { ...base, mode: "select", notes: new Map() };
        } else {
          const added = add(start);
          setSelected([]);
          gesture.current = {
            ...base,
            mode: "resize",
            group: `add ${added[0]?.id}`,
            notes: new Map(added.map((note) => [note.id, note])),
          };
        }
      },

      onPointerMove(event: React.PointerEvent<HTMLElement>) {
        const current = gesture.current;
        if (!current) return;
        const point = toPoint(event);
        const { start, notes, group, grabbed } = current;

        if (current.mode === "select") {
          const inside = clip.filter(({ at, pitch }) => {
            const row = pitches.indexOf(pitch) + 0.5;
            return (
              at >= Math.min(start.x, point.x) &&
              at <= Math.max(start.x, point.x) &&
              row >= Math.min(start.y, point.y) &&
              row <= Math.max(start.y, point.y)
            );
          });
          setSelected(inside.map(({ id }) => id));
          setBox({ from: start, to: point });
          return;
        }

        const x = snapTo(point.x - start.x);
        const rows = Math.floor(point.y) - Math.floor(start.y);
        if (x === 0 && (rows === 0 || current.mode === "resize")) {
          if (!current.hasMoved) return;
        }
        current.hasMoved = true;
        if (current.mode === "resize") {
          const longest = (note: Note) => steps - note.at;
          const changed = [...notes.values()].map((note) => ({
            ...note,
            length: Math.min(
              longest(note),
              Math.max(Math.min(snap, 1), note.length + x),
            ),
          }));
          lastLength.current = changed[0]?.length ?? lastLength.current;
          replace(changed, group);
          return;
        }
        const changed = move(notes, x, rows);
        const next = changed.find(({ id }) => id === grabbed);
        const shown = clip.find(({ id }) => id === grabbed);
        if (next && next.pitch !== shown?.pitch) preview(next.pitch);
        replace(changed, group);
      },

      onPointerUp() {
        const current = gesture.current;
        gesture.current = null;
        setBox(null);
        if (!current?.grabbed || current.hasMoved) return;
        change((notes) => notes.filter(({ id }) => id !== current.grabbed));
        setSelected([]);
      },

      onPointerCancel() {
        gesture.current = null;
        setBox(null);
      },

      onClick(event: React.MouseEvent<HTMLElement>) {
        const { pointerType } = event.nativeEvent as PointerEvent;
        const isOnNote = (event.target as Element).closest("[data-note]");
        if (pointerType === "touch" && !isOnNote) add(toPoint(event));
      },

      onKeyDown(event: React.KeyboardEvent) {
        const isCommand = event.ctrlKey || event.metaKey;
        if (isCommand && event.key === "a") {
          setSelected(clip.map(({ id }) => id));
        } else if (selected.length === 0) {
          return;
        } else if (event.key === "Delete" || event.key === "Backspace") {
          change((notes) => notes.filter(({ id }) => !selected.includes(id)));
        } else if (isCommand && event.key === "d") {
          const copied = [...pick(selected).values()];
          const from = Math.min(...copied.map(({ at }) => at));
          const to = Math.max(...copied.map(({ at, length }) => at + length));
          const copies = copied
            .map((note) => ({
              ...note,
              id: createId(),
              at: note.at + to - from,
            }))
            .filter(({ at }) => at < steps);
          change((notes) => [...notes, ...copies]);
          setSelected(copies.map(({ id }) => id));
        } else if (event.key.startsWith("Arrow")) {
          const [x, rows] = {
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
            ArrowLeft: [-snap, 0],
            ArrowRight: [snap, 0],
          }[event.key]!;
          replace(move(pick(selected), x, rows), `nudge ${track.id}`);
        } else {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
      },
    },
  };
}
