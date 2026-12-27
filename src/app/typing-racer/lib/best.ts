const STORAGE_KEY = "typing_racer_high_score";

function load() {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(saved) ? Math.max(0, saved) : 0;
  } catch {
    return 0;
  }
}

const listeners = new Set<() => void>();
let current: number | undefined;

/** The best speed so far, in words per minute, or 0 before the first race. */
export const bestStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  get: () => (current ??= load()),
  set(wpm: number) {
    current = wpm;
    try {
      localStorage.setItem(STORAGE_KEY, String(wpm));
    } catch {
      // Storage can be full or blocked. The record lasts until a reload.
    }
    listeners.forEach((listener) => listener());
  },
};
