import { useState } from "react";

import { randomBetween } from "../../lib/random";
import type { TrickProps } from "../../stages";
import styles from "../../styles.module.css";
import { SlipperyButton } from "../slippery-button";

const createThrow = () => ({
  id: Math.random(),
  style: {
    "--x": randomBetween(0.1, 0.9),
    "--height": `${randomBetween(55, 85)}vh`,
    "--drift": `${randomBetween(-18, 18)}vw`,
    "--spin": `${randomBetween(-1, 1)}turn`,
  } as React.CSSProperties,
});

/** Somebody keeps throwing it into the air. */
export function Thrown({ says, onCaught }: TrickProps) {
  const [toss, setToss] = useState(createThrow);

  return (
    <div
      key={toss.id}
      style={toss.style}
      className={styles.thrown}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setToss(createThrow());
      }}
    >
      <SlipperyButton onCaught={onCaught}>{says}</SlipperyButton>
    </div>
  );
}
