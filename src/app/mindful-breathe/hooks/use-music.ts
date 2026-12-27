import { useEffect, useEffectEvent, useRef } from "react";

const VOLUME = 0.45;
const FADE_STEP_MS = 50;
const FADE_SECONDS = 2.5;

/** Fades the audio element in and out as `isPlaying` changes. */
export function useMusic(isPlaying: boolean, onError: () => void) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const handleError = useEffectEvent(onError);

  useEffect(() => {
    const audio = audioRef.current!;
    if (isPlaying) {
      if (audio.paused) audio.volume = 0;
      audio.play().catch((error: unknown) => {
        // Pausing before playback begins is not a failure.
        if (error instanceof DOMException && error.name === "AbortError")
          return;
        handleError();
      });
    } else if (audio.paused) {
      return;
    }

    // Tracked separately, because iOS ignores changes to the volume.
    let volume = audio.volume;
    const step = (VOLUME * FADE_STEP_MS) / (FADE_SECONDS * 1000);
    const fade = setInterval(() => {
      volume += isPlaying ? step : -step;
      audio.volume = Math.min(VOLUME, Math.max(0, volume));
      if (volume > 0 && volume < VOLUME) return;
      clearInterval(fade);
      if (!isPlaying) audio.pause();
    }, FADE_STEP_MS);
    return () => clearInterval(fade);
  }, [isPlaying]);

  return audioRef;
}
