import { createStore, readStorage, writeStorage } from "../lib/store";

const STORAGE_KEY = "solar-system-settings";

const DEFAULTS = {
  hasSound: true,
  showOrbits: true,
  showNames: true,
  showZone: false,
  isHintOpen: true,
  isCometHintOpen: true,
};

export type Settings = typeof DEFAULTS;

const store = createStore<Settings>({
  fallback: DEFAULTS,
  load: () => {
    try {
      const saved = JSON.parse(readStorage(STORAGE_KEY) ?? "{}");
      return { ...DEFAULTS, ...saved };
    } catch {
      return null;
    }
  },
  save: (settings) => writeStorage(STORAGE_KEY, JSON.stringify(settings)),
});

export function useSettings() {
  const settings = store.useValue();
  const update = (change: Partial<Settings>) =>
    store.set({ ...settings, ...change });
  return [settings, update] as const;
}
