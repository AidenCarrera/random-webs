import { useEffect, useEffectEvent, useRef } from "react";

/** Quiet enough to hear the countdown over it. */
const VOLUME = 0.2;

function createPlayer() {
  const context = new AudioContext();
  const track = new Audio("/typing-racer/cyberpunk.mp3");
  track.loop = true;
  // iPhones ignore the volume of an audio element, but not a gain node.
  new MediaElementAudioSourceNode(context, { mediaElement: track })
    .connect(new GainNode(context, { gain: VOLUME }))
    .connect(context.destination);
  return { context, track };
}

/** Starts with the first click or key press, since browsers block it before. */
export function useMusic(isOn: boolean) {
  const playerRef = useRef<ReturnType<typeof createPlayer>>(null);

  const update = useEffectEvent(() => {
    const player = playerRef.current;
    if (!player) return;
    if (isOn && !document.hidden) {
      void player.context.resume();
      // Blocked or interrupted, so the next click or key tries again.
      player.track.play().catch(() => {});
    } else {
      player.track.pause();
    }
  });

  const start = useEffectEvent(() => {
    if (isOn) playerRef.current ??= createPlayer();
    update();
  });

  useEffect(() => {
    const handleInput = () => start();
    const handleVisibility = () => update();
    window.addEventListener("click", handleInput);
    window.addEventListener("keydown", handleInput);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("click", handleInput);
      window.removeEventListener("keydown", handleInput);
      document.removeEventListener("visibilitychange", handleVisibility);
      playerRef.current?.track.pause();
      void playerRef.current?.context.close();
      playerRef.current = null;
    };
  }, []);

  useEffect(() => {
    update();
  }, [isOn]);
}
