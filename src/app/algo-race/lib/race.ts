import { ALGORITHMS } from "./algorithms";
import { measure } from "./benchmark";
import type { Sort } from "./sorts";

/** How long the slowest one takes to replay. */
export const RACE_MS = 20_000;
// Anything quicker would be over before it could be seen.
const MIN_REPLAY_MS = 300;
const FRAME_MS = 1000 / 60;

/** One algorithm's race. Its replay is a slowed-down copy of the real run. */
export type Run = {
  realMs: number;
  replayMs: number;
  /** Snapshots of the array, one after another. */
  frames: Uint8Array<ArrayBuffer>;
};

/** Snapshots from start to finish, evenly spread over all the changes. */
export function record(sort: Sort, data: number[], maxFrames: number) {
  let changes = 0;
  sort(data, () => changes++);

  const count = Math.min(maxFrames, changes);
  const frames = new Uint8Array((count + 1) * data.length);
  frames.set(data);

  let change = 0;
  let frame = 1;
  sort(data, (values) => {
    change++;
    if (change < Math.round((frame * changes) / count)) return;
    frames.set(values, frame * data.length);
    frame++;
  });
  return frames;
}

/** The runs come in the same order as the algorithms. */
export function runRace(data: number[]) {
  const times = ALGORITHMS.map(({ sort }) => measure(sort, data));
  const slowest = Math.max(...times);

  return ALGORITHMS.map(({ sort }, index): Run => {
    const realMs = times[index];
    const replayMs = Math.max(MIN_REPLAY_MS, (RACE_MS * realMs) / slowest);
    const frames = record(sort, data, Math.ceil(replayMs / FRAME_MS));
    return { realMs, replayMs, frames };
  });
}

/** The array as it looked partway through, and just before that. */
export function getSnapshots({ frames }: Run, size: number, progress: number) {
  const last = frames.length / size - 1;
  const index = Math.min(last, Math.floor(progress * (last + 1)));
  const at = (frame: number) =>
    frames.subarray(frame * size, (frame + 1) * size);
  return { current: at(index), previous: at(Math.max(0, index - 1)) };
}

/** Pairs that are the wrong way around. Zero means sorted. */
export function countInversions(values: ArrayLike<number>) {
  // A Fenwick tree that counts the values seen so far, from the right.
  const seen = new Uint16Array(257);
  let inversions = 0;
  for (let i = values.length - 1; i >= 0; i--) {
    for (let v = values[i]; v > 0; v -= v & -v) inversions += seen[v];
    for (let v = values[i] + 1; v < seen.length; v += v & -v) seen[v]++;
  }
  return inversions;
}
