import { useEffect, useState } from "react";

import type { Run } from "../lib/race";

/** Runs the race for real in a worker. Undefined until it's ready to replay. */
export function usePreparedRace(data: number[]) {
  const [prepared, setPrepared] = useState<{
    data: number[];
    runs?: Run[];
    hasFailed?: boolean;
  }>({ data });

  useEffect(() => {
    let isCurrent = true;
    const worker = new Worker(
      new URL("../lib/race-worker.ts", import.meta.url),
    );
    worker.onmessage = ({ data: runs }: MessageEvent<Run[]>) =>
      setPrepared({ data, runs });
    worker.onerror = () => {
      // A worker that is stopped while it loads fails too.
      if (isCurrent) setPrepared({ data, hasFailed: true });
    };
    worker.postMessage(data);
    return () => {
      isCurrent = false;
      worker.terminate();
    };
  }, [data]);

  return prepared.data === data ? prepared : { data };
}
