import { useSyncExternalStore } from "react";

import { DEFAULT_SETTINGS, settingsStore } from "../lib/settings";

export function useSettings() {
  const settings = useSyncExternalStore(
    settingsStore.subscribe,
    settingsStore.get,
    () => DEFAULT_SETTINGS,
  );
  return [settings, settingsStore.update] as const;
}
