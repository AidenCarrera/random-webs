import { useEffect, useEffectEvent, useState } from "react";

export type TimerMode = "focus" | "break";

/** Alternates between focusing and taking a break. */
export function useTimer(
  minutes: Record<TimerMode, number>,
  onFinish: () => void,
) {
  const [mode, setMode] = useState<TimerMode>("focus");
  // Null until it's started, when the length can still change.
  const [remaining, setRemaining] = useState<number | null>(null);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [finishedSessions, setFinishedSessions] = useState(0);

  const secondsLeft = remaining ?? minutes[mode] * 60;

  const reset = (nextMode = mode) => {
    setMode(nextMode);
    setRemaining(null);
    setEndsAt(null);
  };

  const toggle = () => {
    setRemaining(secondsLeft);
    setEndsAt(endsAt === null ? Date.now() + secondsLeft * 1000 : null);
  };

  const tick = useEffectEvent((end: number) => {
    const left = (end - Date.now()) / 1000;
    if (left > 0) {
      setRemaining(left);
      return;
    }
    if (mode === "focus") setFinishedSessions(finishedSessions + 1);
    reset(mode === "focus" ? "break" : "focus");
    onFinish();
  });

  useEffect(() => {
    if (endsAt === null) return;
    const interval = setInterval(() => tick(endsAt), 250);
    // Hidden tabs can slow intervals down to one a minute, but not this.
    const timeout = setTimeout(() => tick(endsAt), endsAt - Date.now());
    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [endsAt]);

  return {
    mode,
    secondsLeft: Math.ceil(secondsLeft),
    isRunning: endsAt !== null,
    hasStarted: remaining !== null,
    finishedSessions,
    toggle,
    reset,
  };
}

export type Timer = ReturnType<typeof useTimer>;
