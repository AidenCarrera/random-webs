import { useSyncExternalStore } from "react";

import { DISCOVERY_IDS, type DiscoveryId } from "../lib/discoveries";

const STORAGE_KEY = "falling-sand-discoveries";
const NOTHING: DiscoveryId[] = [];

const listeners = new Set<() => void>();
let found: DiscoveryId[] | undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function load() {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "");
    if (Array.isArray(saved)) {
      return DISCOVERY_IDS.filter((id) => saved.includes(id));
    }
  } catch {
    // Nothing saved, or nothing usable, is an empty notebook.
  }
  return NOTHING;
}

const get = () => (found ??= load());

/** Writes a discovery down. False if it's an old one. */
export function writeDown(id: DiscoveryId) {
  if (get().includes(id)) return false;
  found = [...get(), id];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(found));
  } catch {
    // Storage can be full or blocked. The notebook still works until a reload.
  }
  listeners.forEach((listener) => listener());
  return true;
}

export const useNotebook = () =>
  useSyncExternalStore(subscribe, get, () => NOTHING);
