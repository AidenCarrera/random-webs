import { useEffect, useRef, useState } from "react";

import type { Garden } from "../lib/garden";
import { isNight, type Look } from "../lib/look";
import { GardenSound } from "../lib/sound";

/** Sound starts out off, because browsers only allow it after a click. */
export function useSound({ marks }: Garden, { weather, hour }: Look) {
  const soundRef = useRef<GardenSound>(null);
  const [isOn, setIsOn] = useState(false);
  const hasWater = marks.some(({ kind }) => kind === "water");
  const isRaining = weather === "Rain";
  const isDark = isNight(hour);

  useEffect(() => () => soundRef.current?.close(), []);

  useEffect(
    () => soundRef.current?.setScene({ hasWater, isRaining, isNight: isDark }),
    [isOn, hasWater, isRaining, isDark],
  );

  const toggle = async () => {
    if (isOn) {
      soundRef.current?.stop();
      setIsOn(false);
      return;
    }
    try {
      soundRef.current ??= new GardenSound();
      await soundRef.current.start();
      setIsOn(true);
    } catch (error) {
      console.error("The garden's sound can't start:", error);
    }
  };

  return { soundRef, isOn, toggle };
}
