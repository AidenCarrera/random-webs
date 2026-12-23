import { useEffect, useRef } from "react";

import styles from "../styles.module.css";

const FIRST_REPEAT_MS = 300;
const REPEAT_MS = 80;

type HoldButtonProps = {
  label: string;
  tone?: "danger" | "primary";
  onPress: () => void;
  /** The icon. */
  children: React.ReactNode;
};

/** Acts as soon as it is pressed, then keeps repeating while held. */
export function HoldButton({
  label,
  tone,
  onPress,
  children,
}: HoldButtonProps) {
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const repeat = (delay: number) => {
    onPress();
    timerRef.current = setTimeout(() => repeat(REPEAT_MS), delay);
  };
  const stop = () => clearTimeout(timerRef.current);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      data-tone={tone}
      className={styles.button}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        stop();
        repeat(FIRST_REPEAT_MS);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(event) => event.preventDefault()}
      onClick={(event) => {
        // Pointers were already handled, so this is the keyboard.
        if (event.detail === 0) onPress();
      }}
    >
      {children}
      <span className={styles.buttonLabel}>{label}</span>
    </button>
  );
}
