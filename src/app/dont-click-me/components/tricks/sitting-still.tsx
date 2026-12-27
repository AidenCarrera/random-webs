import type { TrickProps } from "../../stages";
import styles from "../../styles.module.css";
import { TalkingButton } from "../talking-button";

export function SittingStill({ says, onCaught }: TrickProps) {
  return (
    <TalkingButton onClick={onCaught} className={styles.centered}>
      {says}
    </TalkingButton>
  );
}
