import { useEffect, useEffectEvent, useRef, useState } from "react";

import type { Mode } from "../lib/modes";
import { getEnd, getRing } from "../lib/run";

/** Lets the last frantic clicks of a run pass without starting a new one. */
export const REST_MS = 1500;

/** One run, from the first click until the ring is empty. */
export function useRun(
  mode: Mode,
  onFinish: (times: number[], seconds: number) => void,
) {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  // Seconds from the first click to each one, itself included.
  const [times, setTimes] = useState<number[]>([]);
  const [seconds, setSeconds] = useState(0);
  const finishedAt = useRef(-Infinity);

  const press = (time: number) => {
    if (startedAt === null) {
      if (time - finishedAt.current < REST_MS) return;
      setStartedAt(time);
      setTimes([0]);
      setSeconds(0);
      return;
    }
    const now = (time - startedAt) / 1000;
    if (getRing(mode, times, now) > 0) setTimes([...times, now]);
  };

  const reset = () => {
    finishedAt.current = -Infinity;
    setStartedAt(null);
    setTimes([]);
    setSeconds(0);
  };

  /** Returns whether the run goes on. */
  const advance = useEffectEvent((time: number, start: number) => {
    // A frame can be stamped slightly before the click that led to it.
    const now = Math.max(0, (time - start) / 1000);
    if (getRing(mode, times, now) > 0) {
      setSeconds(now);
      return true;
    }
    // Frames stop in a hidden tab, so this can be long after the end.
    const end = getEnd(mode, times);
    finishedAt.current = time;
    setSeconds(end);
    setStartedAt(null);
    onFinish(times, end);
    return false;
  });

  useEffect(() => {
    if (startedAt === null) return;
    const loop = (time: number) => {
      if (advance(time, startedAt)) frame = requestAnimationFrame(loop);
    };
    let frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [startedAt]);

  return { isRunning: startedAt !== null, times, seconds, press, reset };
}
