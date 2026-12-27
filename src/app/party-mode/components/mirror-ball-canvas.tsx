import { useEffect, useRef } from "react";

import { MirrorBall } from "../lib/mirror-ball";
import styles from "../styles.module.css";

export function MirrorBallCanvas({ isOn }: { isOn: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ballRef = useRef<MirrorBall>(null);

  useEffect(() => {
    // Built the first time it's needed, because most parties never get there.
    if (isOn && !ballRef.current) {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      try {
        ballRef.current = new MirrorBall(canvasRef.current!);
      } catch (error) {
        console.warn("The party goes on without a mirror ball:", error);
      }
    }
    ballRef.current?.show(isOn);
  }, [isOn]);

  useEffect(() => () => ballRef.current?.stop(), []);

  return (
    <canvas ref={canvasRef} aria-hidden="true" className={styles.mirrorBall} />
  );
}
