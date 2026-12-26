import { useEffect, useSyncExternalStore } from "react";

import { decodeNote, encodeNote, FIRST_NOTE, type Note } from "../lib/note";

const STORAGE_KEY = "currency-creator";
const ADDRESS_DELAY_MS = 400;

const listeners = new Set<() => void>();
let current: Note | null = null;
let addressTimer: ReturnType<typeof setTimeout> | undefined;

function readSaved() {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function get() {
  current ??= decodeNote(window.location.hash.slice(1) || readSaved());
  return current;
}

function set(change: Partial<Note>) {
  current = { ...get(), ...change };
  for (const listener of listeners) listener();
  try {
    localStorage.setItem(STORAGE_KEY, encodeNote(current));
  } catch {
    // Private windows can refuse. The address still has it.
  }
  // Browsers limit how often the address may change.
  clearTimeout(addressTimer);
  addressTimer = setTimeout(writeAddress, ADDRESS_DELAY_MS);
}

function writeAddress() {
  const text = encodeNote(get());
  const { pathname } = window.location;
  window.history.replaceState(null, "", text ? `#${text}` : pathname);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The note, kept in the browser and in the address, so links share it. */
export function useNote() {
  const note = useSyncExternalStore(subscribe, get, () => FIRST_NOTE);

  useEffect(() => {
    const openLink = () => {
      current = null;
      for (const listener of listeners) listener();
    };
    window.addEventListener("hashchange", openLink);
    return () => {
      window.removeEventListener("hashchange", openLink);
      // Too late to put it in the address of another page.
      clearTimeout(addressTimer);
      current = null;
    };
  }, []);

  return [note, set, writeAddress] as const;
}
