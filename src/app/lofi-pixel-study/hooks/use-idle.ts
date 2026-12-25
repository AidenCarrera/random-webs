import { useEffect, useState } from "react";

const ACTIVITY = ["pointermove", "pointerdown", "keydown"] as const;

/** True once nobody has moved, tapped, or typed for a while. */
export function useIdle(delay: number) {
  const [isIdle, setIsIdle] = useState(false);

  useEffect(() => {
    let timeout = setTimeout(setIsIdle, delay, true);
    const wake = () => {
      setIsIdle(false);
      clearTimeout(timeout);
      timeout = setTimeout(setIsIdle, delay, true);
    };
    ACTIVITY.forEach((name) => window.addEventListener(name, wake));
    return () => {
      clearTimeout(timeout);
      ACTIVITY.forEach((name) => window.removeEventListener(name, wake));
    };
  }, [delay]);

  return isIdle;
}
