import { TAROT_CARDS, type TarotCard } from "../data/cards";
import styles from "../styles.module.css";

type MedallionProps = { card: TarotCard; className: string };

/** The art of the 1909 deck, stamped in gold foil. */
export function Medallion({ card, className }: MedallionProps) {
  const file = String(TAROT_CARDS.indexOf(card)).padStart(2, "0");

  return (
    <div aria-hidden="true" className={`${styles.medallion} ${className}`}>
      <div style={{ maskImage: `url(/arcana-tarot/${file}.webp)` }} />
    </div>
  );
}
