export const randomBetween = (min: number, max: number) =>
  min + Math.random() * (max - min);

/** A place in the room for `.placed`, at least a bit away from the middle. */
export function pickSpot() {
  const angle = Math.random() * Math.PI * 2;
  const reach = randomBetween(0.35, 0.5);
  return {
    "--x": 0.5 + Math.cos(angle) * reach,
    "--y": 0.5 + Math.sin(angle) * reach,
  } as React.CSSProperties;
}

/** Swaps every item with a random one that hasn't had its turn yet. */
export function shuffle<T>(items: readonly T[]) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const other = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[other]] = [shuffled[other], shuffled[i]];
  }
  return shuffled;
}
