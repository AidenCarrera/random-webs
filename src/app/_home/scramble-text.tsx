"use client";

import { useEffect, useRef, useState } from "react";

const DURATION_MS = 520;

type ScrambleTextProps = {
  text: string;
  delay: number;
};

/**
 * Resolves text from question marks once it scrolls into view. The real text
 * stays in the DOM for layout and assistive technology while an aria-hidden
 * overlay shows the animation.
 */
export function ScrambleText({ text, delay }: ScrambleTextProps) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const overlayRef = useRef<HTMLSpanElement>(null);
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    const overlay = overlayRef.current;

    if (
      !root ||
      !overlay ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let frame = 0;
    let timer = 0;

    // Characters resolve roughly left to right, with some jitter.
    const characters = [...text];
    const resolveAt = characters.map(
      (_, index) =>
        ((index / characters.length) * 0.65 + Math.random() * 0.35) *
        DURATION_MS,
    );

    const run = () => {
      const startedAt = performance.now();

      const tick = (now: number) => {
        overlay.textContent = characters
          .map((character, index) =>
            character === " " || now - startedAt >= resolveAt[index]
              ? character
              : "?",
          )
          .join("");

        if (overlay.textContent === text) {
          setIsAnimating(false);
        } else {
          frame = requestAnimationFrame(tick);
        }
      };

      // Fill the overlay before the real text hides.
      tick(startedAt);
      setIsAnimating(true);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          timer = window.setTimeout(run, delay);
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(root);

    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [text, delay]);

  return (
    <span ref={rootRef} className="relative inline-block">
      <span className={isAnimating ? "opacity-0" : undefined}>{text}</span>
      <span
        ref={overlayRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        hidden={!isAnimating}
      />
    </span>
  );
}
