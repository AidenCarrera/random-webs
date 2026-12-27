import { useEffect, useState } from "react";

import type { Beeper } from "../lib/beeper";
import { getTones, type Tone } from "../lib/morse";

type Playing = {
  text: string;
  tones: Tone[];
  startTime: number;
  unitSeconds: number;
};

/** Plays text as Morse and follows along with what is sounding. */
export function usePlayback(beeper: Beeper, unitSeconds: number) {
  const [playing, setPlaying] = useState<Playing | null>(null);
  const [toneIndex, setToneIndex] = useState(-1);
  const [isOn, setIsOn] = useState(false);

  const play = (text: string) => {
    const tones = getTones(text);
    if (tones.length === 0) return;
    setToneIndex(-1);
    setPlaying({
      text,
      tones,
      startTime: beeper.play(tones, unitSeconds),
      unitSeconds,
    });
  };

  const stop = () => {
    if (playing) beeper.release();
    setPlaying(null);
    setIsOn(false);
  };

  useEffect(() => {
    if (!playing) return;
    const { tones, startTime, unitSeconds } = playing;
    let index = -1;

    const follow = () => {
      const now = (beeper.time - startTime) / unitSeconds;
      while (index + 1 < tones.length && tones[index + 1].start <= now) index++;
      const tone = tones.at(index);
      const isSounding =
        index >= 0 && tone !== undefined && now < tone.start + tone.length;

      setToneIndex(index);
      setIsOn(isSounding);
      if (index === tones.length - 1 && !isSounding) setPlaying(null);
      else frame = requestAnimationFrame(follow);
    };
    let frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [playing, beeper]);

  // Undefined until the first tone sounds.
  const tone = playing?.tones[toneIndex];

  return {
    isPlaying: playing !== null,
    isOn,
    tone,
    letter: tone && [...playing!.text.toUpperCase()][tone.character],
    play,
    stop,
  };
}
