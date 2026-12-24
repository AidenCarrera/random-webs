import { useEffect, useEffectEvent, useState } from "react";

import type { Phase } from "../lib/patterns";

type Step = {
  phase: Phase;
  index: number;
  phaseStartedAt: number;
  sessionStartedAt: number;
  breaths: number;
};

/** Steps through the phases, stopping after the given minutes, if any. */
export function useSession(phases: Phase[], minutes: number | null) {
  const [step, setStep] = useState<Step | null>(null);
  const [completedBreaths, setCompletedBreaths] = useState<number | null>(null);

  const start = (firstPhases: Phase[]) => {
    const now = performance.now();
    setCompletedBreaths(null);
    setStep({
      phase: firstPhases[0],
      index: 0,
      phaseStartedAt: now,
      sessionStartedAt: step?.sessionStartedAt ?? now,
      breaths: step?.breaths ?? 0,
    });
  };

  const stop = () => {
    setStep(null);
    setCompletedBreaths(null);
  };

  const advance = useEffectEvent((current: Step) => {
    const now = performance.now();
    const index = (current.index + 1) % phases.length;
    const breaths = current.breaths + (index === 0 ? 1 : 0);
    const isOver =
      minutes !== null && now - current.sessionStartedAt >= minutes * 60_000;

    // Always finish the breath before ending.
    if (index === 0 && isOver) {
      setStep(null);
      setCompletedBreaths(breaths);
      return;
    }
    setStep({
      ...current,
      phase: phases[index],
      index,
      phaseStartedAt: now,
      breaths,
    });
  });

  useEffect(() => {
    if (!step) return;
    const timeout = setTimeout(advance, step.phase.seconds * 1000, step);
    return () => clearTimeout(timeout);
  }, [step]);

  return { step, completedBreaths, start, stop };
}
