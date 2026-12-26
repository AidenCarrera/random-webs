import { useEffect, useEffectEvent, useRef, type RefObject } from "react";

import type { CityRace, Stage } from "../lib/city/stage";
import styles from "../styles.module.css";

/** The longest step after a pause, in seconds. */
const MAX_STEP = 0.1;

type CityProps = {
  race: CityRace | null;
  /** The part of the page that's left open for the car. */
  viewRef: RefObject<HTMLElement | null>;
};

/** The road through the city. The game also works without it. */
export function City({ race, viewRef }: CityProps) {
  const frameRef = useRef<HTMLDivElement>(null);

  const advance = useEffectEvent((stage: Stage, seconds: number) => {
    const frame = frameRef.current!.getBoundingClientRect();
    const view = viewRef.current?.getBoundingClientRect();
    if (view) {
      // In a race the car is right above the text, where you're looking.
      const y = race ? view.bottom : view.top + view.height / 2;
      stage.focus = (y - frame.top) / frame.height;
    }
    stage.race = race;
    stage.update(seconds);
  });

  useEffect(() => {
    const frame = frameRef.current!;
    const isCalm = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let stage: Stage | undefined;
    let observer: ResizeObserver | undefined;
    let request = 0;
    let isGone = false;

    // Loaded on its own, so the menu doesn't have to wait for it.
    import("../lib/city/stage")
      .then(({ Stage }) => {
        if (isGone) return;
        const city = new Stage(isCalm);
        stage = city;
        frame.append(city.canvas);
        const resize = () => city.resize(frame.clientWidth, frame.clientHeight);
        resize();
        observer = new ResizeObserver(resize);
        observer.observe(frame);

        let last = performance.now();
        const animate = (now: number) => {
          advance(city, Math.min(MAX_STEP, Math.max(0, now - last) / 1000));
          last = now;
          request = requestAnimationFrame(animate);
        };
        request = requestAnimationFrame(animate);
      })
      .catch((error) => console.error("Failed to draw the city:", error));

    return () => {
      isGone = true;
      cancelAnimationFrame(request);
      observer?.disconnect();
      stage?.canvas.remove();
      stage?.dispose();
    };
  }, []);

  return <div ref={frameRef} aria-hidden="true" className={styles.city} />;
}
