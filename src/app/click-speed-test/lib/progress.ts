import { MODES, type Mode } from "./modes";
import { getPace } from "./run";

const STORAGE_KEY = "click-speed-test-progress";
const RECENT_LIMIT = 8;

export type Score = { clicks: number; cps: number };
export type Result = Score & {
  id: number;
  mode: Mode;
  pace: number[];
  isRecord: boolean;
};

export type Progress = {
  mode: Mode;
  records: Partial<Record<Mode, Score>>;
  recent: Result[];
};

export const NO_PROGRESS: Progress = { mode: 10, records: {}, recent: [] };

const isScore = (score: Score) =>
  typeof score?.clicks === "number" && typeof score.cps === "number";
const isResult = (result: Result) =>
  isScore(result) && MODES.includes(result.mode) && Array.isArray(result.pace);

function load(): Progress {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    const { mode, records, recent }: Progress = { ...NO_PROGRESS, ...saved };
    if (
      MODES.includes(mode) &&
      Object.values(records).every(isScore) &&
      recent.every(isResult)
    ) {
      return { mode, records, recent };
    }
  } catch {
    // Blocked or damaged storage starts over.
  }
  return NO_PROGRESS;
}

const listeners = new Set<() => void>();
let current: Progress | undefined;

/** Kept outside React, so the server can render without the saved records. */
export const progressStore = {
  subscribe(listener: () => void) {
    const reload = () => {
      current = undefined;
      listener();
    };
    listeners.add(listener);
    // Another tab saved something.
    window.addEventListener("storage", reload);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", reload);
    };
  },
  get: () => (current ??= load()),
  update(change: Partial<Progress>) {
    current = { ...progressStore.get(), ...change };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch {
      // Storage can be full or blocked. Records still work until a reload.
    }
    listeners.forEach((listener) => listener());
  },
};

export function addResult(mode: Mode, times: number[], seconds: number) {
  const { records, recent } = progressStore.get();
  const clicks = times.length;
  const score = { clicks, cps: clicks / seconds };
  const isRecord = clicks > (records[mode]?.clicks ?? 0);
  const result: Result = {
    ...score,
    id: Date.now(),
    mode,
    pace: getPace(times, Math.ceil(seconds)),
    isRecord,
  };

  progressStore.update({
    records: isRecord ? { ...records, [mode]: score } : records,
    recent: [result, ...recent].slice(0, RECENT_LIMIT),
  });
}
