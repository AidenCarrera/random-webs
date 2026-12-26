export type Rhythm = {
  /** Beats per cycle, and corners on its shape. */
  count: number;
  color: string;
  /** As a MIDI number. */
  note: number;
};

export const RHYTHMS: Rhythm[] = [
  { count: 1, color: "#faf9f6", note: 71 },
  { count: 2, color: "#fc8c74", note: 72 },
  { count: 3, color: "#f59851", note: 74 },
  { count: 4, color: "#e6cb53", note: 76 },
  { count: 5, color: "#90cb67", note: 77 },
  { count: 6, color: "#55c991", note: 79 },
  { count: 7, color: "#40c4bb", note: 81 },
  { count: 8, color: "#4bbdd9", note: 83 },
  { count: 9, color: "#5c9fe6", note: 84 },
  { count: 10, color: "#7e7aeb", note: 86 },
  { count: 11, color: "#c270de", note: 88 },
  { count: 12, color: "#e66e9c", note: 89 },
];

export const getRhythm = (count: number) => RHYTHMS[count - 1];

/** A rhythm that is playing. Any of its beats can be silenced. */
export type Layer = { count: number; beats: boolean[] };

export const createLayer = (count: number): Layer => ({
  count,
  beats: Array(count).fill(true),
});

export const BPM = { min: 40, max: 220 };

const BEATS_PER_CYCLE = 4;

export const getCycleSeconds = (bpm: number) => (60 / bpm) * BEATS_PER_CYCLE;

/** One beat being struck. Positions count whole cycles since the start. */
export type Strike = { count: number; beat: number; position: number };

export const getStrikes = (layers: Layer[], from: number, to: number) =>
  layers.flatMap(({ count, beats }) => {
    const strikes: Strike[] = [];
    // Both ends round the same way, so ranges that meet never skip or repeat.
    const end = Math.ceil(to * count);
    for (let index = Math.ceil(from * count); index < end; index++) {
      const beat = index % count;
      if (beats[beat]) strikes.push({ count, beat, position: index / count });
    }
    return strikes;
  });
