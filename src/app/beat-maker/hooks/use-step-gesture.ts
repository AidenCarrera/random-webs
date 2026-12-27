import { useRef } from "react";

import type { Note } from "../lib/beat.ts";
import {
  changeClip,
  createId,
  getNewNote,
  getStepNotes,
  setStep,
} from "../lib/edits.ts";
import { useStudio } from "./use-studio.tsx";

const DRAG_PIXELS = 6;
/** How far a drag goes from silent to full. */
const LEVEL_PIXELS = 110;

/** Steps to the right, and rows down. */
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

type Cell = { trackId: string; step: number };
type Gesture = Cell & {
  /** Keeps everything one drag does together as one edit. */
  group: string;
  x: number;
  y: number;
  mode: "tap" | "paint" | "level";
  /** Whether painting adds or erases. */
  isOn: boolean;
  last: Cell;
  velocity: number;
};

function findCell(element: Element | null): Cell | null {
  const cell = element?.closest<HTMLElement>("[data-step]");
  if (!cell) return null;
  return { trackId: cell.dataset.track!, step: Number(cell.dataset.step) };
}

/**
 * Tap a step to switch it, drag sideways to paint, and drag up or down to
 * change how loud it is. Goes on whatever contains the steps.
 */
export function useStepGesture({ hasTouch }: { hasTouch: boolean }) {
  const { beat, edit, pattern, getSoundOf, selectTrack, track } = useStudio();
  /** One for each finger. */
  const gestures = useRef(new Map<number, Gesture>());

  const getNotes = (trackId: string) => pattern.clips[trackId] ?? [];

  const changeNotes = (
    trackId: string,
    change: (notes: Note[]) => Note[],
    group?: string,
  ) => edit((old) => changeClip(old, pattern.id, trackId, change), group);

  const set = (
    { trackId, step }: Cell,
    isOn: boolean,
    group: string,
    from = step,
  ) => {
    const owner = beat.tracks.find(({ id }) => id === trackId)!;
    const note = getNewNote(getNotes(trackId), getSoundOf(owner), beat);
    const first = Math.min(from, step);
    const steps = Array.from(
      { length: Math.abs(step - from) + 1 },
      (_, index) => first + index,
    );
    changeNotes(
      trackId,
      (notes) =>
        steps.reduce((all, each) => setStep(all, each, isOn, note), notes),
      group,
    );
  };

  const toggle = (cell: Cell) => {
    const notes = getStepNotes(getNotes(cell.trackId), cell.step);
    set(cell, notes.length === 0, createId());
  };

  return {
    onPointerDown(event: React.PointerEvent<HTMLElement>) {
      if (event.button !== 0) return;
      if (event.pointerType === "touch" && !hasTouch) return;
      const cell = findCell(event.target as Element);
      if (!cell) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      selectTrack(cell.trackId);
      const [note] = getStepNotes(getNotes(cell.trackId), cell.step);
      const group = createId();
      gestures.current.set(event.pointerId, {
        ...cell,
        group,
        x: event.clientX,
        y: event.clientY,
        mode: "tap",
        isOn: !note,
        last: cell,
        velocity: note?.velocity ?? 0.8,
      });
      if (!note) set(cell, true, group);
    },

    onPointerMove(event: React.PointerEvent) {
      const current = gestures.current.get(event.pointerId);
      if (!current) return;
      const x = Math.abs(event.clientX - current.x);
      const y = Math.abs(event.clientY - current.y);
      if (current.mode === "tap" && Math.max(x, y) > DRAG_PIXELS) {
        current.mode = x > y ? "paint" : "level";
        if (current.mode === "paint") set(current, current.isOn, current.group);
      }
      if (current.mode === "paint") {
        const element = document.elementFromPoint(event.clientX, event.clientY);
        const cell = findCell(element);
        const { last, isOn } = current;
        if (!cell || (cell.step === last.step && cell.trackId === last.trackId))
          return;
        // A quick drag jumps over steps, so this fills in the ones between.
        set(
          cell,
          isOn,
          current.group,
          cell.trackId === last.trackId ? last.step : cell.step,
        );
        current.last = cell;
      } else if (current.mode === "level") {
        const change = (current.y - event.clientY) / LEVEL_PIXELS;
        const velocity = Math.min(1, Math.max(0.1, current.velocity + change));
        const { trackId, step } = current;
        changeNotes(
          trackId,
          (notes) => {
            const inStep = getStepNotes(notes, step);
            return notes.map((note) =>
              inStep.includes(note) ? { ...note, velocity } : note,
            );
          },
          current.group,
        );
      }
    },

    onPointerUp(event: React.PointerEvent) {
      const current = gestures.current.get(event.pointerId);
      if (current?.mode === "tap" && !current.isOn)
        set(current, false, current.group);
      gestures.current.delete(event.pointerId);
    },

    onPointerCancel(event: React.PointerEvent) {
      gestures.current.delete(event.pointerId);
    },

    onKeyDown(event: React.KeyboardEvent<HTMLElement>) {
      const cell = findCell(event.target as Element);
      const [steps, rows] = ARROWS[event.key] ?? [0, 0];
      if (!cell || (!steps && !rows)) return;
      event.preventDefault();
      const index = beat.tracks.findIndex(({ id }) => id === cell.trackId);
      const next = beat.tracks[index + rows]?.id;
      event.currentTarget
        .querySelector<HTMLElement>(
          `[data-track="${next}"][data-step="${cell.step + steps}"]`,
        )
        ?.focus();
    },

    /** Only for the keyboard, and for touch where a drag has to scroll. */
    onClick(event: React.MouseEvent) {
      const cell = findCell(event.target as Element);
      if (!cell) return;
      const { pointerType } = event.nativeEvent as PointerEvent;
      const isKeyboard = event.detail === 0;
      if (!isKeyboard && (pointerType !== "touch" || hasTouch)) return;
      // The first tap on another track picks it, so scrolling stays harmless.
      if (cell.trackId === track?.id || isKeyboard) toggle(cell);
      else selectTrack(cell.trackId);
    },
  };
}
