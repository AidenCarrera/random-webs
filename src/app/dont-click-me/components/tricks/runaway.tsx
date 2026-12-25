import { useEffect, useRef, useState } from "react";

import { Runner } from "../../lib/runner";
import type { TrickProps } from "../../stages";
import styles from "../../styles.module.css";
import { TalkingButton } from "../talking-button";

export function Runaway({ says, onCaught }: TrickProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [isTired, setIsTired] = useState(false);

  useEffect(() => {
    const button = buttonRef.current!;
    const floor = button.parentElement!;
    const getRoom = () => ({
      width: floor.clientWidth,
      height: floor.clientHeight,
    });
    const size = { width: button.offsetWidth, height: button.offsetHeight };
    const runner = new Runner(size, getRoom());

    let mouse: { x: number; y: number } | null = null;
    const watchMouse = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const { x, y } = floor.getBoundingClientRect();
      mouse = { x: event.clientX - x, y: event.clientY - y };
    };

    let lastTime = performance.now();
    const loop = (time: number) => {
      runner.step(Math.min(0.05, (time - lastTime) / 1000), getRoom(), mouse);
      lastTime = time;
      const { x, y } = runner.position;
      button.style.translate = `${x}px ${y}px`;
      if (runner.isTired) setIsTired(true);
      animation = requestAnimationFrame(loop);
    };
    let animation = requestAnimationFrame(loop);

    window.addEventListener("pointermove", watchMouse);
    return () => {
      cancelAnimationFrame(animation);
      window.removeEventListener("pointermove", watchMouse);
    };
  }, []);

  return (
    <TalkingButton
      ref={buttonRef}
      onClick={onCaught}
      className={styles.running}
    >
      {isTired ? "I need a break" : says}
    </TalkingButton>
  );
}
