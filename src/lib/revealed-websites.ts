import { useSyncExternalStore } from "react";

const STORAGE_KEY = "random-webs-revealed-websites";

function readStorage() {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function parsePaths(saved: string | null): string[] {
  try {
    const paths: unknown = JSON.parse(saved ?? "[]");
    return Array.isArray(paths)
      ? paths.filter((path) => typeof path === "string")
      : [];
  } catch {
    // Corrupt data counts as empty. The next save replaces it.
    return [];
  }
}

function subscribeToOtherTabs(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

export function readRevealedWebsites() {
  return parsePaths(readStorage());
}

/** Empty on the server and during hydration, then the saved paths. */
export function useRevealedWebsites() {
  return parsePaths(
    useSyncExternalStore(subscribeToOtherTabs, readStorage, () => null),
  );
}

export function markWebsiteRevealed(path: string) {
  const revealed = readRevealedWebsites();
  if (revealed.includes(path)) return;

  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([...revealed, path]),
    );
  } catch {
    // Storage is blocked or full, so the discovery is not saved.
  }
}
