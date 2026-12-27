import { useEffect, useRef } from "react";

import styles from "../styles.module.css";

const PIXELS_PER_SECOND = 90;

type Pulse = { start: number; end: number };

/** A strip chart of the line, which jumps while the signal is on. */
export function SignalTrace({ isOn }: { isOn: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pulses = useRef<Pulse[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const now = performance.now();
    const last = pulses.current.at(-1);

    if (isOn) pulses.current.push({ start: now, end: Infinity });
    else if (last) last.end = Math.min(last.end, now);

    const draw = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      const scale = Math.min(devicePixelRatio, 2);
      canvas.width = width * scale;
      canvas.height = height * scale;
      ctx.scale(scale, scale);

      const time = performance.now();
      const toX = (at: number) =>
        width - ((time - Math.min(at, time)) / 1000) * PIXELS_PER_SECOND;
      const [low, high] = [height * 0.76, height * 0.26];

      pulses.current = pulses.current.filter(({ end }) => toX(end) > 0);
      ctx.moveTo(0, low);
      for (const { start, end } of pulses.current) {
        ctx.lineTo(toX(start), low);
        ctx.lineTo(toX(start), high);
        ctx.lineTo(toX(end), high);
        ctx.lineTo(toX(end), low);
      }
      ctx.lineTo(width, low);
      ctx.strokeStyle = "#ffab2e";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (pulses.current.length > 0) frame = requestAnimationFrame(draw);
    };
    let frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [isOn]);

  return <canvas ref={canvasRef} aria-hidden="true" className={styles.trace} />;
}
