import { useEffect, useRef } from "react";

import { isTypingTarget } from "@/lib/keyboard";

import type { Point } from "../lib/plans";

/** A tap lasts at least this long, which is enough to take one step. */
const SHORTEST_PRESS_MS = 90;

const DIRECTIONS: Record<string, Point> = {
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
  ArrowRight: { x: 1, y: 0 },
  KeyD: { x: 1, y: 0 },
};

/** Returns a function that tells where the held keys point, if anywhere. */
export function useArrows() {
  /** When each key went down. */
  const pressedRef = useRef(new Map<string, number>());

  useEffect(() => {
    const pressed = pressedRef.current;
    const press = (event: KeyboardEvent) => {
      if (!(event.code in DIRECTIONS) || isTypingTarget(event.target)) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      if (!event.repeat) pressed.set(event.code, event.timeStamp);
    };
    const release = ({ code, timeStamp }: KeyboardEvent) => {
      const start = pressed.get(code);
      if (start === undefined) return;
      const left = SHORTEST_PRESS_MS - (timeStamp - start);
      if (left <= 0) {
        pressed.delete(code);
        return;
      }
      setTimeout(() => {
        // Unless it's down again already.
        if (pressed.get(code) === start) pressed.delete(code);
      }, left);
    };
    const releaseAll = () => pressed.clear();

    window.addEventListener("keydown", press);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", releaseAll);
    return () => {
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", releaseAll);
    };
  }, []);

  return (): Point | null => {
    const sum = { x: 0, y: 0 };
    for (const code of pressedRef.current.keys()) {
      sum.x += DIRECTIONS[code].x;
      sum.y += DIRECTIONS[code].y;
    }
    return sum.x === 0 && sum.y === 0 ? null : sum;
  };
}
