import { useCallback, useReducer } from "react";

const LIMIT = 200;
/** Edits of the same kind this close together are undone in one go. */
const GROUP_MS = 700;

type History<T> = {
  past: T[];
  present: T;
  future: T[];
  group?: string;
  editedAt: number;
};

type Action<T> =
  | { type: "edit"; change: (value: T) => T; group?: string; now: number }
  | { type: "reset"; value: T }
  | { type: "undo" }
  | { type: "redo" };

const start = <T>(present: T): History<T> => ({
  past: [],
  present,
  future: [],
  editedAt: 0,
});

function reduce<T>(history: History<T>, action: Action<T>): History<T> {
  const { past, present, future } = history;
  switch (action.type) {
    case "edit": {
      const next = action.change(present);
      if (next === present) return history;
      const isSameGroup =
        action.group !== undefined &&
        action.group === history.group &&
        action.now - history.editedAt < GROUP_MS;
      return {
        past: isSameGroup ? past : [...past, present].slice(-LIMIT),
        present: next,
        future: [],
        group: action.group,
        editedAt: action.now,
      };
    }
    case "reset":
      return start(action.value);
    case "undo": {
      const previous = past.at(-1);
      if (previous === undefined) return history;
      return {
        past: past.slice(0, -1),
        present: previous,
        future: [present, ...future],
        editedAt: 0,
      };
    }
    case "redo": {
      const [next, ...rest] = future;
      if (next === undefined) return history;
      return {
        past: [...past, present],
        present: next,
        future: rest,
        editedAt: 0,
      };
    }
  }
}

type Edit<T> = (change: (value: T) => T, group?: string) => void;

/** A value with undo and redo. Give a drag a group, and it counts as one edit. */
export function useHistory<T>(initial: T) {
  const [history, dispatch] = useReducer(reduce<T>, initial, start<T>);

  const edit: Edit<T> = useCallback(
    (change, group) =>
      dispatch({ type: "edit", change, group, now: performance.now() }),
    [],
  );
  const undo = useCallback(() => dispatch({ type: "undo" }), []);
  const redo = useCallback(() => dispatch({ type: "redo" }), []);
  const reset = useCallback(
    (value: T) => dispatch({ type: "reset", value }),
    [],
  );

  return {
    value: history.present,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    edit,
    undo,
    redo,
    reset,
  };
}
