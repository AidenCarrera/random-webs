import type { Button } from "./buttons";
import type { Lcd } from "./lcd";

/** Whatever is running on the console right now. */
export type Screen = {
  /** Read out by screen readers. */
  status: string;
  /** Held directions press again and again. */
  repeats?: boolean;
  /** Knows the START and SELECT buttons, instead of just A and B. */
  hasPause?: boolean;
  press: (button: Button) => void;
  release?: (button: Button) => void;
  tap?: (x: number, y: number) => void;
  /** Takes a letter from a keyboard, if it wants one. */
  type?: (key: string) => boolean;
  shake?: (strength: number) => void;
  update: (seconds: number) => void;
  draw: (lcd: Lcd) => void;
};

export type MenuRow = {
  label: string;
  value: string;
  change?: (step: number) => void;
  /** Happens on release, because browsers don't open files before that. */
  run?: () => void;
};
