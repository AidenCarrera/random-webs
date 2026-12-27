"use client";

import { Shuffle } from "lucide-react";
import type { PointerEvent } from "react";

import styles from "./explore-button.module.css";
import { ScrambleText } from "./scramble-text";

type ExploreButtonProps = {
  /** Title of the website being opened, if any. */
  destination: string | undefined;
  onClick: () => void;
};

function pullTowardPointer(event: PointerEvent<HTMLButtonElement>) {
  if (event.pointerType !== "mouse") return;
  const { currentTarget: button, clientX, clientY } = event;
  const { left, top, width, height } = button.getBoundingClientRect();
  const x = (clientX - left - width / 2) * 0.15;
  const y = (clientY - top - height / 2) * 0.25;
  button.style.setProperty("--pull-x", `${x}px`);
  button.style.setProperty("--pull-y", `${y}px`);
}

function release({ currentTarget: button }: PointerEvent<HTMLButtonElement>) {
  button.style.removeProperty("--pull-x");
  button.style.removeProperty("--pull-y");
}

export function ExploreButton({ destination, onClick }: ExploreButtonProps) {
  const isLeaving = destination !== undefined;

  return (
    <button
      type="button"
      onClick={onClick}
      onPointerMove={pullTowardPointer}
      onPointerLeave={release}
      disabled={isLeaving}
      className={`${styles.button} group relative isolate max-w-full rounded-full p-0.5 transition-[translate,scale] duration-400 ease-out-back focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white active:scale-97 disabled:cursor-wait motion-safe:translate-x-(--pull-x,0px) motion-safe:translate-y-(--pull-y,0px)`}
    >
      <span aria-hidden="true" className={styles.glow} />
      <span aria-hidden="true" className={styles.ring} />
      <span className="relative flex items-center justify-center gap-3 rounded-full bg-zinc-100 px-6 py-5 text-sm font-black tracking-[0.18em] text-black uppercase transition-colors duration-300 group-hover:bg-white sm:gap-4 sm:px-10 sm:text-base sm:tracking-[0.28em]">
        <Shuffle
          aria-hidden="true"
          className={`size-5 shrink-0 transition-[rotate] duration-500 ease-out-back group-hover:rotate-180 ${isLeaving ? "motion-safe:animate-spin" : ""}`}
        />
        <span
          aria-live="polite"
          className="grid whitespace-nowrap *:col-start-1 *:row-start-1"
        >
          {/* Stays in place to hold the width. */}
          <span className={isLeaving ? "invisible" : undefined}>
            Explore Random Website
          </span>
          {isLeaving && <ScrambleText text={destination} />}
        </span>
      </span>
    </button>
  );
}
