export type Phase = {
  label: "Inhale" | "Hold" | "Exhale";
  seconds: number;
  /** Whether the orb is large by the end of the phase. */
  isFull: boolean;
};

export const PATTERNS = [
  { id: "even", name: "Even" },
  { id: "box", name: "Box" },
  { id: "relax", name: "4-7-8" },
] as const;

export type PatternId = (typeof PATTERNS)[number]["id"];

function createPhases(
  inhale: number,
  holdFull: number,
  exhale: number,
  holdEmpty: number,
): Phase[] {
  const phases: Phase[] = [
    { label: "Inhale", seconds: inhale, isFull: true },
    { label: "Hold", seconds: holdFull, isFull: true },
    { label: "Exhale", seconds: exhale, isFull: false },
    { label: "Hold", seconds: holdEmpty, isFull: false },
  ];
  return phases.filter(({ seconds }) => seconds > 0);
}

export function getPhases(pattern: PatternId, evenSeconds: number) {
  if (pattern === "box") return createPhases(4, 4, 4, 4);
  if (pattern === "relax") return createPhases(4, 7, 8, 0);
  return createPhases(evenSeconds, 0, evenSeconds, 0);
}

export function describePhases(phases: Phase[]) {
  const words = { Inhale: "in", Hold: "hold", Exhale: "out" };
  return phases
    .map(({ label, seconds }) => `${words[label]} ${seconds}s`)
    .join(", ");
}
