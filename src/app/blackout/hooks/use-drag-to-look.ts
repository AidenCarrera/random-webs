import { useRef } from "react";

const RADIANS_PER_PIXEL = 0.006;

/** Looks around by dragging. Older iPhones don't say how far a finger moved. */
export function useDragToLook(onLook: (turn: number, tilt: number) => void) {
  const last = useRef<{ id: number; x: number; y: number }>(null);

  return {
    startDrag({
      currentTarget,
      pointerId,
      clientX,
      clientY,
    }: React.PointerEvent) {
      currentTarget.setPointerCapture(pointerId);
      last.current = { id: pointerId, x: clientX, y: clientY };
    },
    drag({ currentTarget, pointerId, clientX, clientY }: React.PointerEvent) {
      if (last.current?.id !== pointerId) return;
      if (!currentTarget.hasPointerCapture(pointerId)) return;
      onLook(
        (clientX - last.current.x) * RADIANS_PER_PIXEL,
        (last.current.y - clientY) * RADIANS_PER_PIXEL,
      );
      last.current = { id: pointerId, x: clientX, y: clientY };
    },
  };
}
