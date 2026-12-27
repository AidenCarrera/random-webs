import { useEffect, useEffectEvent } from "react";

import { decodeSystem, encodeSystem } from "../lib/link";
import { PRESETS } from "../lib/presets";
import { createStore, readStorage, writeStorage } from "../lib/store";
import type { System } from "../lib/system";

const STORAGE_KEY = "solar-system";
const SAVE_DELAY_MS = 400;
const FIRST = PRESETS[0].system;

let saving: ReturnType<typeof setTimeout> | undefined;

function save(system: System) {
  // The one everybody starts with doesn't need a link.
  const text = system === FIRST ? "" : encodeSystem(system);
  const { pathname } = window.location;
  window.history.replaceState(null, "", text ? `#${text}` : pathname);
  writeStorage(STORAGE_KEY, text);
}

const store = createStore<System>({
  fallback: FIRST,
  load: () =>
    decodeSystem(window.location.hash.slice(1)) ??
    decodeSystem(readStorage(STORAGE_KEY) ?? ""),
  save: (system) => {
    clearTimeout(saving);
    saving = setTimeout(() => save(system), SAVE_DELAY_MS);
  },
});

/** The system, saved in the browser and in the address, so links share it. */
export const useSystem = () => [store.useValue(), store.set] as const;

/** Opens links that get pasted into the address while the page is open. */
export function useLinks(onOpen: () => void) {
  const openLink = useEffectEvent(() => {
    store.reload();
    onOpen();
  });

  useEffect(() => {
    window.addEventListener("hashchange", openLink);
    return () => {
      window.removeEventListener("hashchange", openLink);
      // Too late to put it in the address of another page.
      clearTimeout(saving);
    };
  }, []);
}
