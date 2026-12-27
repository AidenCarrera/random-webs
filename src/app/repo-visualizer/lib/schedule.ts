import type { Commit } from "./history";

/** How long even the longest history takes at normal speed. */
const MAX_SECONDS = 100;
/** A moment to see the seed before anything grows. */
const LEAD_SECONDS = 0.6;

const getPace = ({ changes }: Commit) =>
  0.45 + Math.min(2.4, Math.log2(changes.length + 1) * 0.35);

/** When each commit happens during playback. */
export class Schedule {
  /** One per commit, then the time everything is done. */
  private readonly starts: number[];

  constructor(commits: Commit[]) {
    const paces = commits.map(getPace);
    const natural = paces.reduce((total, pace) => total + pace, 0);
    const scale = Math.min(1, MAX_SECONDS / natural);
    let time = LEAD_SECONDS;
    this.starts = [time, ...paces.map((pace) => (time += pace * scale))];
  }

  get total() {
    return this.starts.at(-1)!;
  }

  /** When a commit starts. Commits before it are over by then. */
  getStart(index: number) {
    return this.starts[index];
  }

  getSlot(index: number) {
    return this.starts[index + 1] - this.starts[index];
  }

  /** How many commits have started before a time. */
  getCursor(time: number) {
    let low = 0;
    let high = this.starts.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (this.starts[middle] < time) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  /** Commits started, including how far the current one has come. */
  getProgress(time: number) {
    const index = this.getCursor(time) - 1;
    if (index < 0) return 0;
    const share = (time - this.starts[index]) / this.getSlot(index);
    return index + Math.min(1, share);
  }
}
