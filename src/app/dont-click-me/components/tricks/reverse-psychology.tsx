import { useEffect, useEffectEvent, useState } from "react";

import type { TrickProps } from "../../stages";
import styles from "../../styles.module.css";
import { TalkingButton } from "../talking-button";

const LINES = ["Go on. Click me", "Click me. Please", "I'm begging you"];
const LINE_MS = 2300;

/** The only way to win is to leave it alone. */
export function ReversePsychology({ says, onCaught, onFooled }: TrickProps) {
  const [line, setLine] = useState(0);
  const [timesFooled, setTimesFooled] = useState(0);
  const lines = [timesFooled ? "Ha. You can't help it" : says, ...LINES];

  const continueBegging = useEffectEvent(() => {
    if (line + 1 < lines.length) setLine(line + 1);
    else onCaught();
  });

  useEffect(() => {
    const timeout = setTimeout(() => continueBegging(), LINE_MS);
    return () => clearTimeout(timeout);
  }, [line, timesFooled]);

  return (
    <TalkingButton
      className={styles.centered}
      onClick={() => {
        onFooled();
        setLine(0);
        setTimesFooled(timesFooled + 1);
      }}
    >
      {lines[line]}
    </TalkingButton>
  );
}
