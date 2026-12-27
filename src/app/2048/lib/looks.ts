import { WIN_VALUE } from "./game";

/** The original colors from 2 up to 2048, and one for everything past it. */
const COLORS = [
  "#eee4da",
  "#ede0c8",
  "#f2b179",
  "#f59563",
  "#f67c5f",
  "#f65e3b",
  "#edcf72",
  "#edcc61",
  "#edc850",
  "#edc53f",
  "#edc22e",
  "#3c3a32",
];

const FIRST_GOLD = 7;
export const WIN_LEVEL = Math.log2(WIN_VALUE);

/** 1 for a 2, 2 for a 4, and so on. */
export const getLevel = (value: number) =>
  Math.min(COLORS.length, Math.max(1, Math.round(Math.log2(value))));

export function getLook(value: number) {
  const level = getLevel(value);
  const isBeyond = level > WIN_LEVEL;
  const isGold = level >= FIRST_GOLD && !isBeyond;
  const ink = isGold ? "#4a2c02" : level < 3 ? "#5f554b" : "#fffaf0";
  return {
    level,
    isGold,
    isBeyond,
    color: COLORS[level - 1],
    ink: isBeyond ? "#f3cf63" : ink,
    height: 0.24 + level * 0.055,
    /** How polished the gold is, from 0 to 1. */
    polish: isGold ? (level - FIRST_GOLD) / (WIN_LEVEL - FIRST_GOLD) : 0,
  };
}
