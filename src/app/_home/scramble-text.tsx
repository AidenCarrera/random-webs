"use client";

import { useEffect, useState } from "react";

const DURATION_MS = 550;

/** Swaps question marks for letters in a scattered but fixed order. */
function resolveText(text: string, progress: number) {
  return [...text]
    .map((letter, index) => {
      const order = ((index * 7) % text.length) / text.length;
      return letter === " " || order < progress ? letter : "?";
    })
    .join("");
}

/** Appears as question marks, then turns into the text. */
export function ScrambleText({ text }: { text: string }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const startedAt = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const next = isCalm ? 1 : Math.min((now - startedAt) / DURATION_MS, 1);
      setProgress(next);
      if (next < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <span>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{resolveText(text, progress)}</span>
    </span>
  );
}
