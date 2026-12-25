import { useEffect, useRef } from "react";

import styles from "../styles.module.css";

const FRAMES_PER_PICTURE = 3;
const NOISE_LENGTH = 2 ** 18;

/** What an old TV shows with nothing on, with new noise in every picture. */
export function Static() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const context = canvas.getContext("2d")!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const noise = Uint32Array.from(
      { length: NOISE_LENGTH },
      () => 0xff000000 + Math.floor(Math.random() * 256) * 0x010101,
    );

    let image: ImageData | null = null;
    let frame = 0;
    const draw = () => {
      animation = requestAnimationFrame(draw);
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;

      const isResized = image?.width !== width || image.height !== height;
      const isDue = !calm.matches && ++frame % FRAMES_PER_PICTURE === 0;
      if (!isResized && !isDue) return;
      if (!image || isResized) {
        canvas.width = width;
        canvas.height = height;
        image = context.createImageData(width, height);
      }

      // Every row starts somewhere else, which is faster than new noise.
      const pixels = new Uint32Array(image.data.buffer);
      for (let start = 0; start < pixels.length; start += width) {
        const from = Math.floor(Math.random() * (NOISE_LENGTH - width));
        pixels.set(noise.subarray(from, from + width), start);
      }
      context.putImageData(image, 0, 0);
    };
    let animation = requestAnimationFrame(draw);

    return () => cancelAnimationFrame(animation);
  }, []);

  return (
    <canvas ref={canvasRef} aria-hidden="true" className={styles.static} />
  );
}
