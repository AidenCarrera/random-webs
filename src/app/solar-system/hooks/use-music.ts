import { useEffect, useEffectEvent, useRef } from "react";

import { Music } from "../lib/music";

/** Starts with the first click or key press, since browsers block it before. */
export function useMusic(isOn: boolean) {
  const musicRef = useRef<Music>(null);

  const start = useEffectEvent(() => {
    if (!isOn) return;
    musicRef.current ??= new Music();
    musicRef.current.play();
  });

  const update = useEffectEvent(() => {
    if (isOn && !document.hidden) musicRef.current?.play();
    else musicRef.current?.pause();
  });

  useEffect(() => {
    window.addEventListener("click", start);
    // Dragging a finger around never turns into a click.
    window.addEventListener("pointerup", start);
    window.addEventListener("keydown", start);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.removeEventListener("click", start);
      window.removeEventListener("pointerup", start);
      window.removeEventListener("keydown", start);
      document.removeEventListener("visibilitychange", update);
      musicRef.current?.close();
      musicRef.current = null;
    };
  }, []);

  useEffect(() => {
    update();
  }, [isOn]);

  return musicRef;
}
