import { useEffect, useEffectEvent, useRef } from "react";

const WIND_DOWN_STEP_MS = 50;
const SLOWEST_RATE = 0.3;

/** Plays from the top, and winds down like a stopping record. */
export function useMusic(isPlaying: boolean, onError: () => void) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const handleError = useEffectEvent(onError);

  useEffect(() => {
    const audio = audioRef.current!;
    if (isPlaying) {
      audio.currentTime = 0;
      audio.playbackRate = 1;
      audio.preservesPitch = false;
      audio.play().catch((error: unknown) => {
        // Pausing before playback begins is not a failure.
        if (error instanceof DOMException && error.name === "AbortError")
          return;
        handleError();
      });
      return;
    }

    if (audio.paused) return;
    const windDown = setInterval(() => {
      if (audio.playbackRate > SLOWEST_RATE) {
        audio.playbackRate -= 0.05;
        return;
      }
      audio.pause();
      clearInterval(windDown);
    }, WIND_DOWN_STEP_MS);
    return () => clearInterval(windDown);
  }, [isPlaying]);

  return audioRef;
}
