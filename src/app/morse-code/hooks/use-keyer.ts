import { useEffect, useEffectEvent, useRef, useState } from "react";

import type { Beeper } from "../lib/beeper";
import { REVERSE_MORSE_CODE } from "../lib/morse";

// Longer than the 3 and 7 units of sent Morse, to leave time to think.
const LETTER_PAUSE_UNITS = 6;
const WORD_PAUSE_UNITS = 20;
const DASH_UNITS = 2;

type KeyerOptions = {
  beeper: Beeper;
  unitSeconds: number;
  onPress: () => void;
  /** Without a letter if the marks don't stand for one. */
  onLetter: (letter: string | undefined) => void;
  onWordPause: () => void;
};

/** Space should still work on focused buttons and in the message. */
function isUsingSpace(target: EventTarget | null) {
  return (
    target instanceof Element &&
    target.matches("textarea, button") &&
    !target.matches("[data-morse-key]")
  );
}

/** Turns presses of the key, or the space bar, into letters. */
export function useKeyer({
  beeper,
  unitSeconds,
  onPress,
  onLetter,
  onWordPause,
}: KeyerOptions) {
  const [isPressed, setIsPressed] = useState(false);
  const [marks, setMarks] = useState("");
  const pressedAt = useRef(0);
  const releasedAt = useRef(Infinity);

  const press = () => {
    if (isPressed) return;
    const now = performance.now();
    const pause = (now - releasedAt.current) / 1000;
    if (pause > WORD_PAUSE_UNITS * unitSeconds) onWordPause();

    onPress();
    beeper.press();
    pressedAt.current = now;
    setIsPressed(true);
  };

  const release = () => {
    if (!isPressed) return;
    const now = performance.now();
    const held = (now - pressedAt.current) / 1000;

    beeper.release();
    releasedAt.current = now;
    setIsPressed(false);
    setMarks(marks + (held < DASH_UNITS * unitSeconds ? "." : "-"));
  };

  const finishLetter = useEffectEvent(() => {
    setMarks("");
    onLetter(REVERSE_MORSE_CODE[marks]);
  });

  useEffect(() => {
    if (isPressed || !marks) return;
    const timeout = setTimeout(
      finishLetter,
      LETTER_PAUSE_UNITS * unitSeconds * 1000,
    );
    return () => clearTimeout(timeout);
  }, [isPressed, marks, unitSeconds]);

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== " " || isUsingSpace(event.target)) return;
    event.preventDefault();
    if (!event.repeat) press();
  });
  const handleKeyUp = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === " ") release();
  });
  const handleBlur = useEffectEvent(release);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, []);

  return { isPressed, marks, press, release };
}
