import { useEffect, useEffectEvent } from "react";

/** Runs before every repaint, for things that move with the music. */
export function useFrame(paint: () => void) {
  const onFrame = useEffectEvent(paint);

  useEffect(() => {
    let request = 0;
    const repaint = () => {
      onFrame();
      request = requestAnimationFrame(repaint);
    };
    request = requestAnimationFrame(repaint);
    return () => cancelAnimationFrame(request);
  }, []);
}
