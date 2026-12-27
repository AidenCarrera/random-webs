import { useRef } from "react";

import { STEPS_PER_BAR } from "../engine/timing.ts";
import { useFrame } from "../hooks/use-frame.ts";
import { useStudio } from "../hooks/use-studio.tsx";
import styles from "./rack.module.css";

type PlayheadProps = {
  /** Runs over a single pattern, even while the song plays. */
  isPatternOnly?: boolean;
};

/** A light that runs over the notes, right on the beat you hear. */
export function Playhead({ isPatternOnly = false }: PlayheadProps) {
  const { beat, getPlace, isPlaying, pattern, view } = useStudio();
  const ref = useRef<HTMLDivElement>(null);
  const wasInView = useRef({ is: false, scrollLeft: 0 });
  const isSong = view === "Song" && !isPatternOnly;

  /** Turns the page when it runs out of view, unless someone scrolled away. */
  const follow = (head: HTMLElement, progress: number) => {
    const scroller = head.closest<HTMLElement>("[data-scroller]");
    if (!scroller || scroller.scrollWidth <= scroller.clientWidth) return;
    const track = head.parentElement!;
    const x = progress * track.offsetWidth;
    const width = scroller.clientWidth - track.offsetLeft;
    const { scrollLeft } = scroller;
    const isInView = x >= scrollLeft && x <= scrollLeft + width;
    const hasScrolled = scrollLeft !== wasInView.current.scrollLeft;
    if (!isInView && wasInView.current.is && !hasScrolled) {
      scroller.scrollLeft = x - width * 0.05;
    }
    wasInView.current = { is: isInView, scrollLeft: scroller.scrollLeft };
  };

  useFrame(() => {
    if (!ref.current || !isPlaying) return;
    const { step, songStep } = getPlace();
    const songBars = beat.song.reduce((sum, { bars }) => sum + bars, 0);
    const progress = isSong
      ? songStep / (songBars * STEPS_PER_BAR)
      : step / (pattern.bars * STEPS_PER_BAR);
    ref.current.style.setProperty("--progress", String(progress));
    follow(ref.current, progress);
  });

  return (
    <div
      className={styles.track}
      data-inset={isPatternOnly || undefined}
      hidden={!isPlaying}
    >
      <div ref={ref} className={styles.playhead} />
    </div>
  );
}
