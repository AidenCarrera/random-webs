import { useEffect, useEffectEvent, useRef } from "react";

import type { PaletteName } from "../lib/palettes";
import { Sound } from "../lib/sound";

export function useSound(
  isOn: boolean,
  palette: PaletteName,
  onError: () => void,
) {
  const soundRef = useRef<Sound>(null);
  const handleError = useEffectEvent(onError);
  const getPalette = useEffectEvent(() => palette);

  useEffect(() => {
    if (!isOn) return;
    let isCancelled = false;
    Sound.load().then(
      (sound) => {
        if (isCancelled) return sound.dispose();
        sound.setPalette(getPalette());
        soundRef.current = sound;
        void sound.unlock();
      },
      (error: unknown) => {
        console.error("Failed to load the sound:", error);
        handleError();
      },
    );

    // Loading can outlast the click that asked for it, so later ones count too.
    const unlock = () => void soundRef.current?.unlock();
    window.addEventListener("pointerup", unlock, true);
    window.addEventListener("keydown", unlock, true);
    return () => {
      isCancelled = true;
      window.removeEventListener("pointerup", unlock, true);
      window.removeEventListener("keydown", unlock, true);
      soundRef.current?.dispose();
      soundRef.current = null;
    };
  }, [isOn]);

  useEffect(() => soundRef.current?.setPalette(palette), [palette]);

  return soundRef;
}
