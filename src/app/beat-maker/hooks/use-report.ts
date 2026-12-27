import { useSyncExternalStore } from "react";

import type { Report } from "../engine/engine.ts";
import type { Player } from "../lib/player.ts";

/** Follows one thing the engine reports, and re-renders only when it changes. */
export function useReport<T extends string | number | boolean | null>(
  player: Player,
  select: (report: Report) => T,
) {
  return useSyncExternalStore(player.subscribe, () => select(player.report));
}
