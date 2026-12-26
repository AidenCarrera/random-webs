import { useEffect, useRef, type KeyboardEvent, type MouseEvent } from "react";
import { BookOpenText } from "lucide-react";
import type { TarotCard as TarotCardData } from "../data/cards";
import styles from "../styles.module.css";
import type { Pick } from "./fan";
import { Medallion } from "./medallion";

interface TarotCardProps {
  readonly card: TarotCardData;
  readonly position: string;
  readonly pick: Pick;
  /** Still waiting for the other cards to be picked. */
  readonly isDisabled: boolean;
  readonly revealed: boolean;
  readonly onReveal: () => void;
  readonly onShowDetails: (card: TarotCardData) => void;
}

export function TarotCard({
  card,
  position,
  pick,
  isDisabled,
  revealed,
  onReveal,
  onShowDetails,
}: TarotCardProps) {
  const flightRef = useRef<HTMLDivElement>(null);
  const isButton = !isDisabled && !revealed;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = flightRef.current!.getBoundingClientRect();
    const x = pick.x - box.x - box.width / 2;
    const y = pick.y - box.y - box.height / 2;
    const flight = flightRef.current!.animate(
      {
        transform: [
          `translate(${x}px, ${y}px) rotate(${pick.angle}deg) scale(${pick.width / box.width})`,
          "none",
        ],
      },
      { duration: 700, easing: "cubic-bezier(0.2, 0.9, 0.3, 1)" },
    );
    return () => flight.cancel();
  }, [pick]);

  const revealIfHidden = () => {
    if (isButton) {
      onReveal();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (isButton && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      onReveal();
    }
  };

  const handleDetailsClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onShowDetails(card);
  };

  return (
    <div
      ref={flightRef}
      className="group/card relative h-full [perspective:1200px]"
    >
      {revealed ? (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-6 rounded-[2rem] bg-[radial-gradient(circle,rgba(255,215,0,0.45),transparent_65%)] ${styles.revealFlash}`}
        />
      ) : null}
      {/* A button until it is revealed, then plain content. */}
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions */}
      <div
        onClick={revealIfHidden}
        onKeyDown={handleKeyDown}
        role={isButton ? "button" : undefined}
        tabIndex={isButton ? 0 : undefined}
        aria-label={isButton ? `Reveal ${position} card` : undefined}
        className={`relative h-full rounded-xl transition-transform duration-700 ease-[cubic-bezier(0.34,1.3,0.64,1)] [transform-style:preserve-3d] focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#ffd700] ${
          revealed ? "[transform:rotateY(180deg)]" : ""
        } ${
          isButton
            ? "cursor-pointer hover:[transform:translateY(-10px)_rotateX(6deg)]"
            : ""
        }`}
      >
        <div
          aria-hidden="true"
          className={`absolute inset-0 overflow-hidden rounded-xl shadow-[0_18px_40px_rgba(0,0,0,0.6)] transition-shadow duration-500 [backface-visibility:hidden] group-hover/card:shadow-[0_24px_60px_rgba(0,0,0,0.65),0_0_40px_rgba(255,215,0,0.22)] ${styles.cardBack}`}
        >
          <span className="pointer-events-none absolute inset-0 bg-linear-to-tr from-transparent via-white/0 to-white/0 opacity-0 transition-opacity duration-500 group-hover/card:via-white/10 group-hover/card:opacity-100" />
        </div>

        <div
          inert={!revealed}
          className="absolute inset-0 flex h-full w-full flex-col items-center justify-between overflow-hidden rounded-xl border-4 border-[#ffd700] bg-linear-to-b from-[#150a26] via-[#1f0f38] to-[#2d1b4e] p-5 shadow-[0_0_50px_rgba(255,215,0,0.2)] [backface-visibility:hidden] [transform:rotateY(180deg)]"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-2 rounded-md border border-[#ffd700]/25"
          />
          <div className="relative w-full text-center">
            <span
              aria-hidden="true"
              className="mb-1 block font-serif text-xs tracking-[0.4em] text-[#ffd700]/60"
            >
              {card.numeral}
            </span>
            <h3 className="mb-2 text-2xl font-bold leading-tight text-[#ffd700]">
              {card.name}
            </h3>
            <div
              aria-hidden="true"
              className="my-2 h-px w-full bg-linear-to-r from-transparent via-[#ffd700]/50 to-transparent"
            />
          </div>

          <Medallion card={card} className="relative w-36" />

          <p className="relative text-center font-serif text-sm italic leading-snug text-balance text-purple-100/90 md:text-base md:leading-snug">
            &quot;{card.meaning}&quot;
          </p>

          <button
            type="button"
            onClick={handleDetailsClick}
            aria-label={`View details for ${card.name}`}
            className="relative z-10 inline-flex items-center gap-1.5 rounded-sm border border-[#ffd700]/40 px-4 py-1.5 font-serif text-xs uppercase tracking-widest text-[#ffd700] transition-all duration-300 hover:border-[#ffd700] hover:bg-[#ffd700] hover:text-[#1a0b2e] hover:shadow-[0_0_20px_rgba(255,215,0,0.4)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffd700] active:scale-95"
          >
            <span className="flex h-4 w-4 items-center justify-center">
              <BookOpenText className="h-4 w-4" />
            </span>
            Details
          </button>
        </div>
      </div>
    </div>
  );
}
