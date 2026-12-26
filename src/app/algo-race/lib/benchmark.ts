import type { Sort } from "./sorts";

const WARMUP_MS = 25;
const MIN_BATCH_MS = 12;
const BATCHES = 5;
const MAX_MS = 120;

/** Browsers blur their clocks, some of them down to a tenth of a second. */
function getClockStep() {
  const start = performance.now();
  let first = start;
  while (first === start) first = performance.now();
  let second = first;
  while (second === first) second = performance.now();
  return second - first;
}

let sink = 0;

function timeBatch(sort: Sort, data: number[], count: number) {
  const start = performance.now();
  // Using the results keeps the compiler from skipping the work.
  for (let i = 0; i < count; i++) sink += sort(data)[0] ?? 0;
  return performance.now() - start;
}

/** Milliseconds one run takes, going by the fastest of a few batches. */
export function measure(sort: Sort, data: number[]) {
  // Quick sorts are timed many at once, for long enough to trust the clock.
  const batchMs = Math.max(MIN_BATCH_MS, getClockStep() * 5);
  const start = performance.now();
  const isWithin = (limit: number) => performance.now() - start < limit;

  let count = 1;
  let elapsed = timeBatch(sort, data, count);
  while (elapsed < batchMs || isWithin(WARMUP_MS)) {
    if (elapsed < batchMs) count *= 2;
    elapsed = timeBatch(sort, data, count);
  }

  let fastest = elapsed / count;
  for (let batch = 0; batch < BATCHES && isWithin(MAX_MS); batch++) {
    fastest = Math.min(fastest, timeBatch(sort, data, count) / count);
  }
  if (!Number.isFinite(sink)) sink = 0;
  return fastest;
}
