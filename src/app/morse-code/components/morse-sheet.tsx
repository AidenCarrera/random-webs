import { X } from "lucide-react";
import localFont from "next/font/local";

import { MORSE_CODE } from "../lib/morse";
import styles from "../styles.module.css";

const kalam = localFont({
  src: "../../../../public/fonts/kalam-700-latin.woff2",
  weight: "700",
});

const CHARACTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890"];

type MorseSheetProps = {
  /** The letter that is sounding. */
  current?: string;
  onPick: (character: string) => void;
  onClose: () => void;
};

export function MorseSheet({ current, onPick, onClose }: MorseSheetProps) {
  return (
    <section
      id="morse-sheet"
      aria-label="Morse sheet"
      className={`${kalam.className} ${styles.sheet}`}
    >
      <h2>Morse Sheet</h2>
      <button type="button" onClick={onClose} aria-label="Close">
        <X size={18} />
      </button>
      <div className={styles.letters}>
        {CHARACTERS.map((character) => (
          <button
            key={character}
            type="button"
            data-current={character === current || undefined}
            onClick={() => onPick(character)}
          >
            {character}
            <span>{MORSE_CODE[character]}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
