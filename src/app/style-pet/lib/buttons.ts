export type Direction = "UP" | "DOWN" | "LEFT" | "RIGHT";
export type Button = Direction | "A" | "B" | "SELECT" | "START";

export const KEYS: Record<string, Button> = {
  ArrowUp: "UP",
  ArrowDown: "DOWN",
  ArrowLeft: "LEFT",
  ArrowRight: "RIGHT",
  w: "UP",
  s: "DOWN",
  a: "LEFT",
  d: "RIGHT",
  // Next to each other, like the round buttons.
  z: "B",
  x: "A",
  " ": "A",
  Backspace: "B",
  Enter: "START",
  Escape: "SELECT",
};
