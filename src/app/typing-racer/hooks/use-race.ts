import { useEffect, useEffectEvent, useState } from "react";

import { beep } from "../lib/beep";
import { bestStore } from "../lib/best";
import {
  createText,
  getRivalSpeeds,
  getWpm,
  readWord,
  type Mode,
} from "../lib/race";

const TICK_MS = 100;
const LOW_BEEP = 440;
const HIGH_BEEP = 880;

export type Race = {
  text: string;
  rivals: number[];
  /** Seconds before the start. */
  countdown: number;
  startedAt: number;
  seconds: number;
  /** Characters typed correctly. */
  position: number;
  mistakes: number;
  /** Characters since the last mistake. */
  streak: number;
  isRecord: boolean;
};

export function useRace() {
  const [race, setRace] = useState<Race | null>(null);
  const isCountingDown = race !== null && race.countdown > 0;
  const isFinished = race !== null && race.position === race.text.length;
  const isRacing = race !== null && !isCountingDown && !isFinished;

  const start = (mode: Mode, laps: number) => {
    beep(LOW_BEEP, 0.1);
    setRace({
      text: createText(laps),
      rivals: getRivalSpeeds(mode, bestStore.get()),
      countdown: 3,
      startedAt: 0,
      seconds: 0,
      position: 0,
      mistakes: 0,
      streak: 0,
      isRecord: false,
    });
  };

  const type = (typed: string) => {
    if (!isRacing) return;
    const { position, isMistake } = readWord(race.text, race.position, typed);
    const next = {
      ...race,
      position,
      mistakes: race.mistakes + (isMistake ? 1 : 0),
      streak: isMistake ? 0 : race.streak + position - race.position,
    };
    if (position < race.text.length) return setRace(next);

    const seconds = (performance.now() - race.startedAt) / 1000;
    const wpm = getWpm(position, seconds);
    const isRecord = wpm > bestStore.get();
    if (isRecord) bestStore.set(wpm);
    setRace({ ...next, seconds, isRecord });
  };

  const tick = useEffectEvent(() => {
    if (!race) return;
    const now = performance.now();
    if (!isCountingDown) {
      setRace({ ...race, seconds: (now - race.startedAt) / 1000 });
      return;
    }
    const countdown = race.countdown - 1;
    if (countdown > 0) beep(LOW_BEEP, 0.1);
    else beep(HIGH_BEEP, 0.3);
    setRace({ ...race, countdown, startedAt: now });
  });

  useEffect(() => {
    if (!isCountingDown && !isRacing) return;
    const interval = setInterval(() => tick(), isCountingDown ? 1000 : TICK_MS);
    return () => clearInterval(interval);
  }, [isCountingDown, isRacing]);

  return {
    race,
    isRacing,
    isFinished,
    start,
    type,
    leave: () => setRace(null),
  };
}
