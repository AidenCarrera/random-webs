import { runRace } from "./race";

/** Timing here keeps the page responsive, and the page from getting in the way. */
self.onmessage = ({ data }: MessageEvent<number[]>) => {
  const runs = runRace(data);
  const transfer = runs.map(({ frames }) => frames.buffer);
  self.postMessage(runs, { transfer });
};
