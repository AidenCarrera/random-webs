import { useEffect, useRef } from "react";

const VOLUME = 0.34;
// Browsers only allow sound once a finger has lifted or a key was pressed.
const UNLOCKS = ["pointerup", "keydown"] as const;

export function useMusic(isOn: boolean) {
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (!isOn) return;
    const audio = audioRef.current!;
    const play = () => {
      audio.volume = VOLUME;
      audio.play().then(stopWaiting, () => {
        // Not allowed yet. The next press tries again.
      });
    };
    const stopWaiting = () =>
      UNLOCKS.forEach((name) => window.removeEventListener(name, play, true));

    UNLOCKS.forEach((name) => window.addEventListener(name, play, true));
    play();
    return () => {
      stopWaiting();
      audio.pause();
    };
  }, [isOn]);

  return audioRef;
}
