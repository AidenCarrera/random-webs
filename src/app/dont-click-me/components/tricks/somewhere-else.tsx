import { useState } from "react";

import { pickSpot } from "../../lib/random";
import type { TrickProps } from "../../stages";
import styles from "../../styles.module.css";
import { TalkingButton } from "../talking-button";

export function SomewhereElse({ says, onCaught }: TrickProps) {
  const [spot] = useState(pickSpot);
  return (
    <TalkingButton onClick={onCaught} style={spot} className={styles.placed}>
      {says}
    </TalkingButton>
  );
}
