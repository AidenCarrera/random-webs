/** Mulberry32. Models use it to come out the same on every visit. */
export function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

export type Random = () => number;

export const between = (random: Random, low: number, high: number) =>
  low + random() * (high - low);

export const pickFrom = <T>(options: readonly T[], random: Random) =>
  options[Math.floor(random() * options.length)];
