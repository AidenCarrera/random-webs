import type { Button } from "../buttons";
import type { Lcd } from "../lcd";
import type { Tune } from "../synth";

export type Play = (tune: Tune, pitch?: number) => void;

/** One round of a game. The console pauses it and starts new ones. */
export type Game = {
  score: number;
  isOver: boolean;
  press: (button: Button) => void;
  release?: (button: Button) => void;
  /** The console itself got pushed sideways. */
  shake?: (strength: number) => void;
  update: (seconds: number) => void;
  draw: (lcd: Lcd) => void;
};
