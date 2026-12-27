import { useState } from "react";

import { shatter } from "../lib/confetti";
import { randomBetween } from "../lib/random";
import styles from "../styles.module.css";

const LAUNCHES_PER_WAVE = 10;

type TossedEmojisProps = {
  emojis: string[];
  count: number;
  onPop: () => void;
};

/** Emojis thrown up from below, which tumble and fall back down. */
export function TossedEmojis({ emojis, count, onPop }: TossedEmojisProps) {
  return (
    <div aria-hidden="true" className={styles.emojis}>
      {Array.from({ length: count }, (_, index) => (
        <TossedEmoji
          key={index}
          emojis={emojis}
          firstBeat={(index % LAUNCHES_PER_WAVE) / 2}
          onPop={onPop}
        />
      ))}
    </div>
  );
}

const createToss = (startBeat: number) => ({
  id: Math.random(),
  choice: Math.random(),
  style: {
    "--start": startBeat,
    // Whole beats, so every throw leaves in time with the music.
    "--flight": Math.round(randomBetween(4, 6)),
    "--height": `${randomBetween(45, 95)}vh`,
    "--drift": `${randomBetween(-14, 14)}vw`,
    "--spin": `${randomBetween(-1.5, 1.5)}turn`,
    left: `${randomBetween(4, 90)}%`,
    fontSize: randomBetween(40, 72),
  } as React.CSSProperties,
});

type TossedEmojiProps = {
  emojis: string[];
  firstBeat: number;
  onPop: () => void;
};

function TossedEmoji({ emojis, firstBeat, onPop }: TossedEmojiProps) {
  const [toss, setToss] = useState(() => createToss(firstBeat));
  const emoji = emojis[Math.floor(toss.choice * emojis.length)];

  return (
    <span
      key={toss.id}
      style={toss.style}
      onAnimationEnd={() => setToss(createToss(0))}
      onPointerDown={(event) => {
        event.stopPropagation();
        shatter(event.clientX, event.clientY, emoji);
        setToss(createToss(1));
        onPop();
      }}
    >
      <span>{emoji}</span>
    </span>
  );
}
