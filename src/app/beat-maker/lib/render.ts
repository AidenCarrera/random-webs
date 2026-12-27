import { Engine } from "../engine/engine.ts";
import type { Target } from "../engine/sequencer.ts";
import { STEPS_PER_BAR } from "../engine/timing.ts";
import type { Sample } from "../engine/voice.ts";
import type { Beat } from "./beat.ts";

const TAIL_SECONDS = 2.5;

type RenderOptions = {
  beat: Beat;
  samples: Map<string, Sample>;
  sampleRate: number;
  target: Target;
  bars: number;
  onProgress?: (progress: number) => void;
};

/** Plays a beat into memory, much faster than it would sound. */
export async function renderBeat({
  beat,
  samples,
  sampleRate,
  target,
  bars,
  onProgress,
}: RenderOptions) {
  const engine = new Engine(beat, sampleRate);
  for (const [id, sample] of samples) {
    engine.receive({ type: "load", id, sample });
  }
  engine.receive({ type: "play", target });

  const barSeconds = (STEPS_PER_BAR / 4) * (60 / beat.bpm);
  const end = Math.round(bars * barSeconds * sampleRate);
  const total = end + TAIL_SECONDS * sampleRate;
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  let frame = 0;
  while (frame < total) {
    if (frame === end) engine.receive({ type: "stop" });
    const limit = frame < end ? end : total;
    const next = Math.min(limit, frame + sampleRate);
    engine.render(left.subarray(frame, next), right.subarray(frame, next));
    frame = next;
    onProgress?.(frame / total);
    // Lets the page breathe between two seconds of sound.
    await new Promise((resolve) => setTimeout(resolve));
  }
  return { left, right };
}
