import type { Mode } from "./modes";

// How fast survival drains the ring, in clicks per second.
const FIRST_DRAIN = 3;
const DRAIN_GROWTH = 0.3;
const CLICKS_PER_RING = 8;

// Below a casual pace everything stays cool.
const CASUAL_CPS = 4;
const FASTEST_CPS = 14;

export const getDrain = (seconds: number) =>
  FIRST_DRAIN + DRAIN_GROWTH * seconds;

/** Clicks the ring has lost since the start. */
const getDrained = (seconds: number) =>
  FIRST_DRAIN * seconds + (DRAIN_GROWTH * seconds ** 2) / 2;

/** How much has to drain before the ring is empty, given when clicks landed. */
function getSupply(times: number[]) {
  let supply = CLICKS_PER_RING;
  for (const time of times) {
    const drained = getDrained(time);
    if (drained >= supply) break;
    // The ring can't hold more than it started with.
    supply = Math.min(supply + 1, drained + CLICKS_PER_RING);
  }
  return supply;
}

/** How full the ring is, from 1 down to 0, when the run is over. */
export function getRing(mode: Mode, times: number[], seconds: number) {
  const ring =
    mode === "survival"
      ? (getSupply(times) - getDrained(seconds)) / CLICKS_PER_RING
      : 1 - seconds / mode;
  return Math.max(0, ring);
}

/** When the ring runs empty without any more clicks. */
export function getEnd(mode: Mode, times: number[]) {
  if (mode !== "survival") return mode;
  // The point where getDrained reaches the supply.
  const root = Math.sqrt(
    FIRST_DRAIN ** 2 + 2 * DRAIN_GROWTH * getSupply(times),
  );
  return (root - FIRST_DRAIN) / DRAIN_GROWTH;
}

/** Clicks in each second of a run. */
export function getPace(times: number[], length: number) {
  const pace = Array<number>(length).fill(0);
  for (const time of times) pace[Math.min(Math.floor(time), length - 1)]++;
  return pace;
}

/** Speed over the last two seconds, which reacts faster than the average. */
export function getCurrentCps(times: number[], seconds: number) {
  const span = Math.min(2, Math.max(1, seconds));
  return times.filter((time) => time > seconds - span).length / span;
}

/** From 0 for a casual pace to 1 for as fast as people get. */
export const getHeat = (cps: number) =>
  Math.min(1, Math.max(0, (cps - CASUAL_CPS) / (FASTEST_CPS - CASUAL_CPS)));
