import { useState } from "react";

import { randomBetween } from "../../lib/random";
import type { TrickProps } from "../../stages";
import styles from "../../styles.module.css";
import { SlipperyButton } from "../slippery-button";

const EDGES = ["left", "bottom", "right", "top"] as const;
const FIRST_LOOK_MS = 1300;
/** It gets careless, and stays out longer every time. */
const EXTRA_LOOK_MS = 130;

/** Looks around the edges of the screen and ducks away again. */
export function Peekaboo({ says, onCaught }: TrickProps) {
  const [look, setLook] = useState({ count: 0, place: 0.5 });

  return (
    <div
      key={look.count}
      data-edge={EDGES[look.count % EDGES.length]}
      className={styles.peeking}
      style={
        {
          "--place": look.place,
          animationDuration: `${FIRST_LOOK_MS + look.count * EXTRA_LOOK_MS}ms`,
        } as React.CSSProperties
      }
      onAnimationEnd={(event) => {
        if (event.target !== event.currentTarget) return;
        setLook({ count: look.count + 1, place: randomBetween(0.2, 0.8) });
      }}
    >
      <SlipperyButton onCaught={onCaught}>{says}</SlipperyButton>
    </div>
  );
}
