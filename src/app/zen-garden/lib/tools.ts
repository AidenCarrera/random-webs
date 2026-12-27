import { TINE_GAP } from "./garden";
import type { ItemKind } from "./items";

export const TOOLS = {
  plant: {
    name: "Plant",
    hint: "Press the sand to plant. Drag to move things.",
  },
  rake: { name: "Rake", hint: "Drag to rake. Tap a stone for a ring." },
  water: { name: "Water", hint: "Drag to pour a stream or a pond." },
  turn: { name: "Turn", hint: "Drag something sideways to turn it." },
  shovel: {
    name: "Shovel",
    hint: "Press things to dig them up, or sweep the sand flat.",
  },
};

export type Tool = keyof typeof TOOLS;

/** In the order of the dock. The keys 1, 2, and so on pick them. */
export const TOOL_NAMES = Object.keys(TOOLS) as Tool[];

export type ToolOptions = {
  /** What to plant. Several kinds take turns at random. */
  kinds: ItemKind[];
  plantSize: number;
  tines: number;
  isWavy: boolean;
  waterWidth: number;
  sweepWidth: number;
};

export const DEFAULT_OPTIONS: ToolOptions = {
  kinds: ["maple"],
  plantSize: 1,
  tines: 5,
  isWavy: false,
  waterWidth: 2.4,
  sweepWidth: 1.6,
};

export const getRakeWidth = ({ tines }: ToolOptions) => tines * TINE_GAP;
