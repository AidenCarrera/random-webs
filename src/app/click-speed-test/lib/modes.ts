/** Seconds on the clock, or "survival", where every click buys more time. */
export const MODES = [5, 10, 30, "survival"] as const;

export type Mode = (typeof MODES)[number];

export const TIERS = [
  { name: "Bronze Clicker", color: "#f59e0b" },
  { name: "Silver Clicker", color: "#a3b1c6" },
  { name: "Gold Clicker", color: "#facc15" },
  { name: "Platinum Clicker", color: "#22d3ee" },
  { name: "Diamond Clicker", color: "#818cf8" },
  { name: "Click Legend", color: "#34d399" },
  { name: "Click God", color: "#ffffff" },
];

/** Clicks it takes to reach each tier. */
export const TARGETS: Record<Mode, number[]> = {
  5: [15, 25, 35, 45, 55, 65, 75],
  10: [30, 50, 70, 90, 110, 130, 150],
  30: [75, 120, 180, 240, 300, 360, 420],
  survival: [20, 70, 140, 240, 370, 520, 700],
};

export const getModeName = (mode: Mode) =>
  mode === "survival" ? "Survival" : `${mode}s`;

/** The best tier reached, or undefined below the first one. */
export const getTier = (mode: Mode, clicks: number) =>
  TIERS[TARGETS[mode].findLastIndex((target) => clicks >= target)];

/** Tiers climbed, where 2.5 is halfway from the second to the third. */
export function getClimb(mode: Mode, clicks: number) {
  const targets = TARGETS[mode];
  const reached = targets.filter((target) => clicks >= target).length;
  if (reached === targets.length) return reached;

  const last = targets[reached - 1] ?? 0;
  return reached + (clicks - last) / (targets[reached] - last);
}
