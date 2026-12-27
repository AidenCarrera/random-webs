import { useEffect, useEffectEvent } from "react";

import { isTypingTarget } from "@/lib/keyboard";

import { useStudio } from "./use-studio.tsx";

export function useShortcuts() {
  const { redo, togglePlaying, toggleRecording, undo } = useStudio();

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (isTypingTarget(event.target)) return;
    const key = event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey) {
      if (key === "y" || (key === "z" && event.shiftKey)) redo();
      else if (key === "z") undo();
      else return;
      event.preventDefault();
      return;
    }
    // A focused button has its own use for these two.
    if (event.repeat || event.target instanceof HTMLButtonElement) return;
    if (key === " ") togglePlaying();
    else if (key === "enter") toggleRecording();
    else return;
    event.preventDefault();
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);
}
