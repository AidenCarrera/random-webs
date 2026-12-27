import type { Beat } from "../lib/beat.ts";
import { BLOCK_FRAMES, Engine, type Command, type Report } from "./engine.ts";

// TypeScript only knows the names of the main thread.
declare const currentFrame: number;
declare const sampleRate: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(
  name: string,
  processor: new (options: { processorOptions: { beat: Beat } }) => object,
): void;

/** A report, and the time on the audio clock it belongs to. */
export type TimedReport = { report: Report; time: number };

/** Runs the engine on the audio thread, where nothing on the page can stall it. */
registerProcessor(
  "beat-engine",
  class extends AudioWorkletProcessor {
    private engine: Engine;

    constructor({ processorOptions }: { processorOptions: { beat: Beat } }) {
      super();
      this.engine = new Engine(processorOptions.beat, sampleRate, (report) =>
        // The report is about the end of the block that is being made.
        this.port.postMessage({
          report,
          time: (currentFrame + BLOCK_FRAMES) / sampleRate,
        }),
      );
      this.port.onmessage = ({ data }: MessageEvent<Command>) =>
        this.engine.receive(data);
    }

    process(_inputs: Float32Array[][], [[left, right]]: Float32Array[][]) {
      this.engine.render(left, right);
      return true;
    }
  },
);
