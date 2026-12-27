import { useRef } from "react";

/** Taps further apart than this start a new count. */
const MAX_GAP_MS = 2000;
const MAX_TAPS = 8;

/** Returns a function to call on every tap, which reports the tempo so far. */
export function useTapTempo(onTempo: (bpm: number) => void) {
  const tapsRef = useRef<number[]>([]);

  return () => {
    const now = performance.now();
    const isNew = now - (tapsRef.current.at(-1) ?? 0) > MAX_GAP_MS;
    const taps = isNew ? [now] : [...tapsRef.current.slice(1 - MAX_TAPS), now];
    tapsRef.current = taps;
    if (taps.length > 1) {
      onTempo((60_000 * (taps.length - 1)) / (now - taps[0]));
    }
  };
}
