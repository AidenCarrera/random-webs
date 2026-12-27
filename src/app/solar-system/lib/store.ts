import { useSyncExternalStore } from "react";

type StoreOptions<T> = {
  /** What the server renders, and what to use when nothing was saved. */
  fallback: T;
  load: () => T | null;
  save: (value: T) => void;
};

/** State outside React, which the browser reads once the page has loaded. */
export function createStore<T>({ fallback, load, save }: StoreOptions<T>) {
  const listeners = new Set<() => void>();
  let current: T | undefined;

  const get = () => (current ??= load() ?? fallback);

  const show = (next: T) => {
    current = next;
    listeners.forEach((listener) => listener());
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  };

  return {
    reload: () => show(load() ?? fallback),
    set(next: T) {
      show(next);
      save(next);
    },
    useValue: () => useSyncExternalStore(subscribe, get, () => fallback),
  };
}

export function readStorage(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    // Storage can be blocked. Everything works without it until a reload.
    return null;
  }
}

export function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Blocked, or full.
  }
}
