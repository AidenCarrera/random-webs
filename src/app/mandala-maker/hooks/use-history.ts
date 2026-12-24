import { useState } from "react";

import type { Stroke } from "../lib/strokes";

type Entry = Stroke | "clear";

/** Every stroke and clear so far, of which the first `done` are in effect. */
export function useHistory() {
  const [{ entries, done }, setHistory] = useState<{
    entries: Entry[];
    done: number;
  }>({ entries: [], done: 0 });

  const current = entries.slice(0, done);
  const strokes = current
    .slice(current.lastIndexOf("clear") + 1)
    .filter((entry) => entry !== "clear");

  const add = (entry: Entry) =>
    setHistory({ entries: [...current, entry], done: done + 1 });

  return {
    strokes,
    canUndo: done > 0,
    canRedo: done < entries.length,
    addStroke: add,
    clear: () => {
      if (strokes.length > 0) add("clear");
    },
    undo: () => setHistory({ entries, done: done - 1 }),
    redo: () => setHistory({ entries, done: done + 1 }),
  };
}
