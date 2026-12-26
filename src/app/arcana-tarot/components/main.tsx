"use client";

import { AnimatePresence, motion, MotionConfig } from "motion/react";

import { cinzel } from "../font";
import { POSITIONS, useTarotReading } from "../hooks/use-reading";
import { CardDetailsModal } from "./card-modal";
import { ConsultCardsButton } from "./consult-button";
import { DrawAgainButton } from "./draw-button";
import { Fan } from "./fan";
import { ArcanaHeader } from "./header";
import { Starfield } from "./ornaments";
import { ShuffleIndicator } from "./shuffle-indicator";
import { TarotSpread } from "./spread";

const stageTransition = { duration: 0.45, ease: [0.16, 1, 0.3, 1] } as const;

export function TarotReadingMain() {
  const {
    stage,
    deck,
    picks,
    revealed,
    selectedCard,
    startReading,
    pickCard,
    revealCard,
    showCardDetails,
    closeCardDetails,
  } = useTarotReading();

  const isPicking = stage === "pick";
  const missing = POSITIONS.length - picks.length;
  const subtitle =
    isPicking && missing > 0
      ? ["Choose one more", "Choose two more", "Choose three cards"][
          missing - 1
        ]
      : "Reveal your fate";

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`relative isolate flex min-h-dvh flex-col items-center justify-center overflow-x-hidden bg-[#1a0b2e] px-4 py-10 font-serif text-[#e0b0ff] ${cinzel.className}`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_20%,#2a1147_0%,#1a0b2e_45%,#0d0519_100%)]"
        />
        <Starfield />

        <ArcanaHeader subtitle={subtitle} />

        <main className="relative z-10 flex w-full max-w-6xl flex-col items-center">
          <AnimatePresence mode="wait">
            <motion.div
              // The places for the cards stay while the fan goes.
              key={isPicking ? "spread" : stage}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12, scale: 0.98 }}
              transition={stageTransition}
              className="flex w-full flex-col items-center"
            >
              {stage === "consult" ? (
                <ConsultCardsButton onClick={startReading} />
              ) : stage === "shuffle" ? (
                <ShuffleIndicator />
              ) : (
                <>
                  <TarotSpread
                    deck={deck}
                    picks={picks}
                    isPicking={isPicking}
                    revealed={revealed}
                    onRevealCard={revealCard}
                    onShowDetails={showCardDetails}
                  />
                  {isPicking && (
                    <Fan
                      count={deck.length}
                      picks={picks}
                      isDisabled={missing === 0}
                      onPick={pickCard}
                    />
                  )}
                </>
              )}
            </motion.div>
          </AnimatePresence>

          {revealed.length === POSITIONS.length && (
            <DrawAgainButton onClick={startReading} />
          )}
        </main>

        <AnimatePresence>
          {selectedCard && (
            <CardDetailsModal card={selectedCard} onClose={closeCardDetails} />
          )}
        </AnimatePresence>

        <div className="hidden h-16 shrink-0 md:block md:h-20" />
      </div>
    </MotionConfig>
  );
}
