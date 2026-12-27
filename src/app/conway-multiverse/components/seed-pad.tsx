import { useRef } from "react";

import { SEED_SIZE } from "../lib/patterns";
import styles from "../styles.module.css";
import { Cells } from "./cells";

type SeedPadProps = {
  seed: Uint8Array;
  onChange: (seed: Uint8Array) => void;
  /** Runs when a stroke begins and ends. */
  onHold: (isHeld: boolean) => void;
};

/** The pattern that every universe starts with, which can be drawn over. */
export function SeedPad({ seed, onChange, onHold }: SeedPadProps) {
  const inkRef = useRef(0);

  const paint = (event: React.PointerEvent, isStart: boolean) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = Math.floor(((event.clientX - box.x) / box.width) * SEED_SIZE);
    const y = Math.floor(((event.clientY - box.y) / box.height) * SEED_SIZE);
    if (x < 0 || y < 0 || x >= SEED_SIZE || y >= SEED_SIZE) return;

    const index = y * SEED_SIZE + x;
    // Starting on a live cell erases.
    if (isStart) inkRef.current = 1 - seed[index];
    if (seed[index] !== inkRef.current)
      onChange(seed.with(index, inkRef.current));
  };

  return (
    <div
      className={styles.pad}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        onHold(true);
        paint(event, true);
      }}
      onPointerMove={(event) => {
        if (event.buttons !== 0) paint(event, false);
      }}
      onPointerUp={() => onHold(false)}
      onPointerCancel={() => onHold(false)}
    >
      <Cells cells={seed} columns={SEED_SIZE} />
    </div>
  );
}
