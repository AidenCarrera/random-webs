import { useEffect, useEffectEvent, useRef } from "react";

import type { Beat } from "../lib/beat.ts";
import { save, type StoredBeat } from "../lib/store.ts";

const DELAY_MS = 150;

/** Keeps the browser's copy of the beat up to date. */
export function useAutosave(
  beat: Beat,
  isEdited: boolean,
  onError: () => void,
) {
  const unsaved = useRef<StoredBeat>(null);
  const hasFailed = useRef(false);

  const write = useEffectEvent(() => {
    if (!unsaved.current) return;
    save("beats", unsaved.current).catch(() => {
      // Once is enough. It would come up again with every edit.
      if (!hasFailed.current) onError();
      hasFailed.current = true;
    });
    unsaved.current = null;
  });

  useEffect(() => {
    // Opening another beat must not swallow the last edit of this one.
    if (unsaved.current && unsaved.current.id !== beat.id) write();
    unsaved.current = { id: beat.id, beat, isEdited, savedAt: Date.now() };
    const timer = setTimeout(write, DELAY_MS);
    return () => clearTimeout(timer);
  }, [beat, isEdited]);

  useEffect(() => {
    const flush = () => write();
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      flush();
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, []);
}
