import { useEffect } from "react";

/** Keeps the screen on, where the browser allows it. */
export function useWakeLock(isActive: boolean) {
  useEffect(() => {
    if (!isActive || !("wakeLock" in navigator)) return;
    // Refused on low battery, which is fine: the screen just dims as usual.
    const request = navigator.wakeLock.request("screen").catch(() => null);
    return () => void request.then((lock) => lock?.release());
  }, [isActive]);
}
