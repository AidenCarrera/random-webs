import { useSyncExternalStore } from "react";

import { NO_PROGRESS, progressStore } from "../lib/progress";

export function useProgress() {
  const progress = useSyncExternalStore(
    progressStore.subscribe,
    progressStore.get,
    () => NO_PROGRESS,
  );
  return [progress, progressStore.update] as const;
}
