import { useEffect, useRef, useState } from "react";

import { pickSpot } from "../../lib/random";
import type { TrickProps } from "../../stages";
import styles from "../../styles.module.css";
import { TalkingButton } from "../talking-button";

/** Somebody turned the light off, but the pointer has a flashlight. */
export function InTheDark({ says, onCaught }: TrickProps) {
  const darknessRef = useRef<HTMLDivElement>(null);
  const [spot] = useState(pickSpot);

  useEffect(() => {
    const point = ({ clientX, clientY }: PointerEvent) => {
      darknessRef.current!.style.setProperty("--light-x", `${clientX}px`);
      darknessRef.current!.style.setProperty("--light-y", `${clientY}px`);
    };
    window.addEventListener("pointerdown", point);
    window.addEventListener("pointermove", point);
    return () => {
      window.removeEventListener("pointerdown", point);
      window.removeEventListener("pointermove", point);
    };
  }, []);

  return (
    <>
      <TalkingButton onClick={onCaught} style={spot} className={styles.placed}>
        {says}
      </TalkingButton>
      <div ref={darknessRef} className={styles.darkness} />
    </>
  );
}
