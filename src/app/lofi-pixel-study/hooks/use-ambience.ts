import { useEffect, useRef } from "react";

import { AmbiencePlayer, type Ambience } from "../lib/ambience";

/** Browsers only allow sound after a click, so this waits until it's enabled. */
export function useAmbience(
  isEnabled: boolean,
  { rain, cafe, vinyl }: Record<Ambience, number>,
) {
  const playerRef = useRef<AmbiencePlayer>(null);

  useEffect(() => {
    if (!isEnabled) return;
    const player = (playerRef.current ??= new AmbiencePlayer());
    player.setVolume("rain", rain);
    player.setVolume("cafe", cafe);
    player.setVolume("vinyl", vinyl);
  }, [isEnabled, rain, cafe, vinyl]);

  useEffect(
    () => () => {
      playerRef.current?.close();
      playerRef.current = null;
    },
    [],
  );
}
