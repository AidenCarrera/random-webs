import { useEffect, useEffectEvent, useRef, useState } from "react";

import type { TrickProps } from "../../stages";
import styles from "../../styles.module.css";
import { TalkingButton } from "../talking-button";

const LINES = ["Hey", "Let go of me", "Let go!", "LET GO!!"];
const LINE_MS = 850;

const isPressKey = (event: React.KeyboardEvent) =>
  event.key === " " || event.key === "Enter";

/** One last fight, which takes holding on instead of a click. */
export function HeldDown({ says, onCaught, onFooled }: TrickProps) {
  /** Assistive tools only send a click, and can't hold anything down. */
  const wasPressed = useRef(false);
  const [isHeld, setIsHeld] = useState(false);
  const [line, setLine] = useState(0);

  const struggle = useEffectEvent(() => {
    if (line + 1 < LINES.length) setLine(line + 1);
    else onCaught();
  });

  useEffect(() => {
    if (!isHeld) return;
    const interval = setInterval(() => struggle(), LINE_MS);
    return () => clearInterval(interval);
  }, [isHeld]);

  const hold = () => {
    wasPressed.current = true;
    setIsHeld(true);
  };

  const release = () => {
    if (isHeld) onFooled();
    setIsHeld(false);
    setLine(0);
  };

  return (
    <TalkingButton
      className={`${styles.centered} ${styles.held}`}
      data-held={isHeld || undefined}
      style={
        {
          "--struggle": isHeld ? line + 1 : 0,
          "--line-ms": `${LINE_MS}ms`,
        } as React.CSSProperties
      }
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        hold();
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onKeyDown={(event) => {
        if (isPressKey(event)) hold();
      }}
      onKeyUp={(event) => {
        if (isPressKey(event)) release();
      }}
      onClick={() => {
        if (!wasPressed.current) setIsHeld(true);
        wasPressed.current = false;
      }}
      onBlur={release}
      onContextMenu={(event) => event.preventDefault()}
    >
      {isHeld ? LINES[line] : says}
    </TalkingButton>
  );
}
