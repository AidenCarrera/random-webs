const POINTS_PER_BEACON = 5000;
/** Shrinks by the second, and is only paid out at the exit. */
const TIME_BONUS = { most: 50_000, seconds: 600 };

export type Progress = {
  /** Patches of the museum that the visitor has scanned, each worth a point. */
  scanned: number;
  found: number;
  seconds: number;
};

export function getScore(
  { scanned, found, seconds }: Progress,
  hasEscaped: boolean,
) {
  const beacons = found * POINTS_PER_BEACON;
  const timeLeft = Math.max(0, 1 - seconds / TIME_BONUS.seconds);
  const time = hasEscaped ? Math.round(TIME_BONUS.most * timeLeft) : 0;
  return { beacons, time, total: scanned + beacons + time };
}
