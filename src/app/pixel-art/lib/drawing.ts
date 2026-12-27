import { isTouchDevice } from "@/lib/touch";

import { createGrid, SIZES, type Grid } from "./grid";
import { addPaper, PAPERS } from "./papers";

const STORAGE_KEY = "pixel-art-drawing";
const HISTORY_LIMIT = 100;

export type Drawing = {
  size: number;
  frames: Grid[];
  /** The frame on the canvas. */
  current: number;
  /** A color, or empty when it's see-through. */
  paper: string;
};

type History = { past: Drawing[]; present: Drawing; future: Drawing[] };

const createDrawing = (size: number): Drawing => ({
  size,
  frames: [createGrid(size)],
  current: 0,
  paper: PAPERS.Clear,
});

export const BLANK: History = {
  past: [],
  present: createDrawing(32),
  future: [],
};

function load(): History {
  try {
    const saved: Drawing = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    if (
      SIZES.includes(saved.size) &&
      saved.frames[saved.current] &&
      saved.frames.every(({ length }) => length === saved.size ** 2)
    ) {
      return { ...BLANK, present: addPaper(saved) };
    }
  } catch {
    // Nothing usable was saved, so start with a blank page.
  }
  // Fingers are too big for the finest grid.
  return { ...BLANK, present: createDrawing(isTouchDevice() ? 16 : 32) };
}

const listeners = new Set<() => void>();
let history: History | undefined;

function set(next: History) {
  history = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next.present));
  } catch {
    // Storage can be full or blocked. The drawing lasts until a reload.
  }
  listeners.forEach((listener) => listener());
}

/** Kept outside React, so the server can render without the saved drawing. */
export const drawingStore = {
  subscribe(listener: () => void) {
    const reload = () => {
      history = undefined;
      listener();
    };
    listeners.add(listener);
    // Another tab changed the drawing.
    window.addEventListener("storage", reload);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", reload);
    };
  },
  get: () => (history ??= load()),
  update(change: Partial<Drawing>) {
    const { past, present } = drawingStore.get();
    set({
      past: [...past, present].slice(-HISTORY_LIMIT),
      present: { ...present, ...change },
      future: [],
    });
  },
  /** Dragging through a color picker is a single change to undo. */
  setPaper(paper: string) {
    const { past, present } = drawingStore.get();
    const isSameChange = past.at(-1)?.frames === present.frames;
    if (!isSameChange) return drawingStore.update({ paper });
    set({ past, present: { ...present, paper }, future: [] });
  },
  /** Looking at another frame isn't a change to undo. */
  showFrame(current: number) {
    const { past, present, future } = drawingStore.get();
    set({ past, present: { ...present, current }, future });
  },
  undo() {
    const { past, present, future } = drawingStore.get();
    if (past.length === 0) return;
    set({
      past: past.slice(0, -1),
      present: past.at(-1)!,
      future: [present, ...future],
    });
  },
  redo() {
    const { past, present, future } = drawingStore.get();
    if (future.length === 0) return;
    set({
      past: [...past, present],
      present: future[0],
      future: future.slice(1),
    });
  },
};
