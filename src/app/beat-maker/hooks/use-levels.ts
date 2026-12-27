import { useRef } from "react";

import type { Player } from "../lib/player.ts";
import { useFrame } from "./use-frame.ts";

const FALL = 0.88;

/**
 * Keeps `--level` up to date on everything marked with `data-level`. One loop
 * does it for all of them, without rendering anything again.
 */
export function useLevels(
  rootRef: React.RefObject<HTMLElement | null>,
  player: Player,
) {
  const levels = useRef(new Map<string, number>());

  useFrame(() => {
    const { peaks, masterPeak } = player.report;
    const elements =
      rootRef.current?.querySelectorAll<HTMLElement>("[data-level]") ?? [];
    const next = new Map<string, number>();
    for (const element of elements) {
      const id = element.dataset.level!;
      const peak = id === "master" ? masterPeak : (peaks[id] ?? 0);
      const old = levels.current.get(id) ?? 0;
      const level = Math.max(Math.sqrt(peak), old * FALL);
      next.set(id, level);
      if (level < 0.004 && old < 0.004) continue;
      element.style.setProperty("--level", level.toFixed(3));
    }
    levels.current = next;
  });
}
