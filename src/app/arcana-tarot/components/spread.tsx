"use client";

import { motion } from "motion/react";
import { useEffect, useRef } from "react";

import type { TarotCard as TarotCardData } from "../data/cards";
import { POSITIONS } from "../hooks/use-reading";
import { TarotCard } from "./card";
import type { Pick } from "./fan";

interface TarotSpreadProps {
  readonly deck: readonly TarotCardData[];
  readonly picks: readonly Pick[];
  /** The places stay small until all are filled, to leave room for the fan. */
  readonly isPicking: boolean;
  readonly revealed: readonly number[];
  readonly onRevealCard: (slot: number) => void;
  readonly onShowDetails: (card: TarotCardData) => void;
}

const growTransition = { duration: 0.7, ease: [0.16, 1, 0.3, 1] } as const;

export function TarotSpread({
  deck,
  picks,
  isPicking,
  revealed,
  onRevealCard,
  onShowDetails,
}: TarotSpreadProps) {
  const ref = useRef<HTMLDivElement>(null);

  // The fan had the focus, and is gone now.
  useEffect(() => {
    if (isPicking) return;
    const firstCard = ref.current!.querySelector<HTMLElement>("[role=button]");
    firstCard?.focus({ preventScroll: true });
  }, [isPicking]);

  return (
    <div
      ref={ref}
      className={`grid w-full ${
        isPicking
          ? "max-w-xl grid-cols-3 gap-3"
          : "grid-cols-1 gap-10 md:grid-cols-3 md:gap-12"
      }`}
    >
      {POSITIONS.map((position, slot) => (
        <div
          key={position}
          className={`flex flex-col items-center ${isPicking ? "gap-2" : "gap-6"}`}
        >
          <motion.p
            layout="position"
            transition={growTransition}
            className={`flex w-full items-center justify-center gap-3 text-center font-bold uppercase text-purple-300/60 ${
              isPicking
                ? "text-xs tracking-wider sm:text-base"
                : "pb-2 text-xl tracking-widest"
            }`}
          >
            <span
              aria-hidden="true"
              className="h-px flex-1 bg-linear-to-r from-transparent to-purple-300/30"
            />
            {position}
            <span
              aria-hidden="true"
              className="h-px flex-1 bg-linear-to-l from-transparent to-purple-300/30"
            />
          </motion.p>

          <motion.div
            layout
            transition={growTransition}
            className={`aspect-2/3 ${
              isPicking
                ? "w-[min(27vw,16dvh)] rounded-lg bg-[#0d0519]/40 outline -outline-offset-1 outline-[#ffd700]/25"
                : "w-64"
            }`}
          >
            {picks[slot] && (
              <TarotCard
                card={deck[picks[slot].index]}
                position={position}
                pick={picks[slot]}
                isDisabled={isPicking}
                revealed={revealed.includes(slot)}
                onReveal={() => onRevealCard(slot)}
                onShowDetails={onShowDetails}
              />
            )}
          </motion.div>
        </div>
      ))}
    </div>
  );
}
