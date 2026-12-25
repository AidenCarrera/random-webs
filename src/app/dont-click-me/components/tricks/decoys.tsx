import { useState } from "react";

import { randomBetween, shuffle } from "../../lib/random";
import type { TrickProps } from "../../stages";
import styles from "../../styles.module.css";
import { TalkingButton } from "../talking-button";

const DECOYS = [
  "Don't lick me",
  "Don't kick me",
  "Don't pick me",
  "Don't trick me",
  "Don't flick me",
  "Don't stick me",
  "Don't clock me",
  "Don't clink me",
  "Don't click you",
  "Don't click moo",
  "Do click me",
];

const deal = (real: string) =>
  shuffle([real, ...DECOYS]).map((says) => ({
    says,
    tilt: `${randomBetween(-7, 7)}deg`,
  }));

/** A crowd, in which only one of them really doesn't want to be clicked. */
export function Decoys({ says, onCaught, onFooled }: TrickProps) {
  const [round, setRound] = useState(0);
  const [buttons, setButtons] = useState(() => deal(says));

  return (
    <div key={round} className={styles.crowd}>
      {buttons.map((button, index) => (
        <TalkingButton
          key={index}
          style={{ rotate: button.tilt, animationDelay: `${index * 30}ms` }}
          onClick={() => {
            if (button.says === says) {
              onCaught();
              return;
            }
            onFooled();
            setButtons(deal(says));
            setRound(round + 1);
          }}
        >
          {button.says}
        </TalkingButton>
      ))}
    </div>
  );
}
