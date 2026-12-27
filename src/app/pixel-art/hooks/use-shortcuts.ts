import { useEffect, useEffectEvent } from "react";

import { isTypingTarget } from "@/lib/keyboard";

import { drawingStore } from "../lib/drawing";

/** Ctrl+Z and Ctrl+Y, plus a single letter for each of the given actions. */
export function useShortcuts(
  isEnabled: boolean,
  actions: Record<string, () => void>,
) {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!isEnabled) return;
    const key = event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey) {
      if (key !== "z" && key !== "y") return;
      event.preventDefault();
      if (key === "y" || event.shiftKey) drawingStore.redo();
      else drawingStore.undo();
      return;
    }
    if (event.altKey || event.repeat || isTypingTarget(event.target)) return;
    actions[key]?.();
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);
}
