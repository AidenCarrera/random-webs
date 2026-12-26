"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { Pick } from "../components/fan";
import { TAROT_CARDS, type TarotCard } from "../data/cards";
import { shuffle } from "../lib/shuffle";

export const POSITIONS = ["Past", "Present", "Future"];

const SHUFFLE_DURATION_MS = 1_500;
/** Lets the last card land before the cards grow. */
const LANDING_DURATION_MS = 800;

type Stage = "consult" | "shuffle" | "pick" | "spread";

export function useTarotReading() {
  const [stage, setStage] = useState<Stage>("consult");
  const [deck, setDeck] = useState<TarotCard[]>([]);
  const [picks, setPicks] = useState<Pick[]>([]);
  const [revealed, setRevealed] = useState<number[]>([]);
  const [selectedCard, setSelectedCard] = useState<TarotCard | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const goToStageLater = (nextStage: Stage, delay: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStage(nextStage), delay);
  };

  const startReading = () => {
    setStage("shuffle");
    setDeck(shuffle(TAROT_CARDS));
    setPicks([]);
    setRevealed([]);
    goToStageLater("pick", SHUFFLE_DURATION_MS);
  };

  const pickCard = (pick: Pick) => {
    const nextPicks = [...picks, pick];
    setPicks(nextPicks);
    if (nextPicks.length === POSITIONS.length) {
      goToStageLater("spread", LANDING_DURATION_MS);
    }
  };

  const closeCardDetails = useCallback(() => setSelectedCard(null), []);

  useEffect(() => () => clearTimeout(timer.current), []);

  return {
    stage,
    deck,
    picks,
    revealed,
    selectedCard,
    startReading,
    pickCard,
    revealCard: (slot: number) => setRevealed([...revealed, slot]),
    showCardDetails: setSelectedCard,
    closeCardDetails,
  };
}
