import { useRef } from "react";

import { useFrame } from "./use-frame.ts";
import { useStudio } from "./use-studio.tsx";

/** Lights up notes as they are played: every element with that `data-at`. */
export function useStruckNotes(rootRef: React.RefObject<HTMLElement | null>) {
  const { getPlace, isPlaying } = useStudio();
  const last = useRef(-1);

  useFrame(() => {
    const step = isPlaying ? Math.floor(getPlace().step) : -1;
    if (step === last.current) return;
    last.current = step;
    const root = rootRef.current;
    for (const note of root?.querySelectorAll("[data-struck]") ?? []) {
      note.removeAttribute("data-struck");
    }
    for (const note of root?.querySelectorAll(`[data-at="${step}"]`) ?? []) {
      note.setAttribute("data-struck", "");
    }
  });
}
