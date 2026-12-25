import { useState } from "react";

import { pickSpot } from "../../lib/random";
import type { TrickProps } from "../../stages";
import styles from "../../styles.module.css";
import { TalkingButton } from "../talking-button";

/** About as big as a bug, and it crawls like one. */
export function Tiny({ says, onCaught }: TrickProps) {
  const [spot] = useState(pickSpot);
  return (
    <TalkingButton
      onClick={onCaught}
      style={spot}
      className={`${styles.placed} ${styles.tiny}`}
    >
      {says}
    </TalkingButton>
  );
}
