/** Cells change color each time their age doubles, from newborn to ancient. */
export const AGE_COLORS = [
  "#ffffff",
  "#ff6bbe",
  "#ff525e",
  "#ffd640",
  "#5ee06c",
  "#30d6d4",
  "#4096ff",
  "#7468ff",
  "#b062f6",
];

export const toRgb = (hex: string) =>
  [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
