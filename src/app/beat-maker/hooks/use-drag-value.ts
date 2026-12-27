import { useRef } from "react";

const FINE = 0.2;

type DragValueOptions = {
  value: number;
  min: number;
  max: number;
  step?: number;
  /** What a double click goes back to. */
  initial: number;
  /** How many pixels up go from the lowest to the highest value. */
  pixels: number;
  onChange: (value: number) => void;
};

/** Turns anything into a slider that is dragged up and down. */
export function useDragValue({
  value,
  min,
  max,
  step = 0,
  initial,
  pixels,
  onChange,
}: DragValueOptions) {
  const drag = useRef<{ y: number; value: number }>(null);

  const change = (next: number) => {
    const limited = Math.min(max, Math.max(min, next));
    const rounded = step ? Math.round(limited / step) * step : limited;
    if (rounded !== value) onChange(rounded);
  };

  return {
    onPointerDown(event: React.PointerEvent<HTMLElement>) {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { y: event.clientY, value };
    },
    onPointerMove(event: React.PointerEvent) {
      if (!drag.current) return;
      const speed = ((max - min) / pixels) * (event.shiftKey ? FINE : 1);
      // Kept unrounded, so that slow drags still get somewhere.
      drag.current.value += (drag.current.y - event.clientY) * speed;
      drag.current.value = Math.min(max, Math.max(min, drag.current.value));
      drag.current.y = event.clientY;
      change(drag.current.value);
    },
    onLostPointerCapture() {
      drag.current = null;
    },
    onDoubleClick() {
      onChange(initial);
    },
    onKeyDown(event: React.KeyboardEvent) {
      const size = step || (max - min) / 50;
      const next = {
        ArrowUp: value + size,
        ArrowRight: value + size,
        ArrowDown: value - size,
        ArrowLeft: value - size,
        PageUp: value + size * 5,
        PageDown: value - size * 5,
        Home: min,
        End: max,
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      change(next);
    },
  };
}
