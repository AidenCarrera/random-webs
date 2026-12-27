import { useRef, useState } from "react";

import { useStudio } from "../hooks/use-studio.tsx";
import type { Note, Track } from "../lib/beat.ts";
import { changeClip } from "../lib/edits.ts";
import styles from "./notes.module.css";

const ROLLS = [1, 2, 3, 4, 6, 8];

type Lane = {
  title: string;
  /** From a note to a height, and back. */
  read: (note: Note) => number;
  write: (height: number) => Partial<Note>;
  format: (note: Note) => string;
};

const toPercent = (value: number) => `${Math.round(value * 100)}`;

const LANES: Record<string, Lane> = {
  Level: {
    title: "How loud each note is",
    read: ({ velocity }) => velocity,
    write: (height) => ({ velocity: Math.max(0.05, height) }),
    format: ({ velocity }) => toPercent(velocity),
  },
  Rolls: {
    title: "How many hits each note is split into",
    read: ({ roll }) => (ROLLS.indexOf(roll) + 1) / ROLLS.length,
    write: (height) => ({
      roll: ROLLS[
        Math.min(ROLLS.length - 1, Math.floor(height * ROLLS.length))
      ],
    }),
    format: ({ roll }) => `×${roll}`,
  },
  Chance: {
    title: "How often each note plays",
    read: ({ chance }) => chance,
    write: (height) => ({ chance: Math.max(0.05, height) }),
    format: ({ chance }) => toPercent(chance),
  },
};

type NoteLaneProps = { track: Track; notes: Note[]; steps: number };

/** One bar for each note. Drag across them to draw a curve. */
export function NoteLane({ track, notes, steps }: NoteLaneProps) {
  const { edit, pattern } = useStudio();
  const [name, setName] = useState("Level");
  const isDrawing = useRef(false);
  const lane = LANES[name];

  const draw = (event: React.PointerEvent<HTMLElement>) => {
    const { left, top, width, height } =
      event.currentTarget.getBoundingClientRect();
    const step = ((event.clientX - left) / width) * steps;
    const value = 1 - (event.clientY - top) / height;
    const limited = Math.min(1, Math.max(0, value));
    // The notes of a chord share a spot, so they all follow along.
    const start = notes
      .map(({ at }) => at)
      .filter((at) => at <= step + 0.1)
      .reduce((latest, at) => Math.max(latest, at), -1);
    if (start < 0 || step - start > 1) return;
    edit(
      (old) =>
        changeClip(old, pattern.id, track.id, (all) =>
          all.map((note) =>
            Math.abs(note.at - start) < 0.01
              ? { ...note, ...lane.write(limited) }
              : note,
          ),
        ),
      `lane ${track.id} ${name}`,
    );
  };

  return (
    <>
      <div role="group" aria-label="Note details" className={styles.lanes}>
        {Object.entries(LANES).map(([other, { title }]) => (
          <button
            key={other}
            type="button"
            title={title}
            aria-pressed={other === name}
            onClick={() => setName(other)}
          >
            {other}
          </button>
        ))}
      </div>
      <div
        className={styles.bars}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          isDrawing.current = true;
          draw(event);
        }}
        onPointerMove={(event) => {
          if (isDrawing.current) draw(event);
        }}
        onLostPointerCapture={() => {
          isDrawing.current = false;
        }}
      >
        {notes.map((note) => (
          <span
            key={note.id}
            style={
              {
                left: `${(note.at / steps) * 100}%`,
                "--height": lane.read(note),
              } as React.CSSProperties
            }
          >
            {name === "Rolls" && note.roll > 1 && lane.format(note)}
          </span>
        ))}
      </div>
    </>
  );
}
