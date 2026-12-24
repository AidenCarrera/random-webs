import localFont from "next/font/local";
import { useEffect, useRef, useState, type RefObject } from "react";

import type { Picture } from "../hooks/use-picture";
import type { Settings, Size } from "../lib/ascii";
import { AsciiScreen } from "../lib/ascii-screen";
import styles from "../styles.module.css";

const courierPrime = localFont({
  src: "../../../../public/fonts/courier-prime-700-normal-latin.woff2",
  weight: "700",
});

type ScreenProps = {
  screenRef: RefObject<AsciiScreen | null>;
  picture: Picture | null;
  settings: Settings;
  grid: Size & { columns: number; rows: number };
  onStageResize: (stage: Size) => void;
  onDropFile: (file: File) => void;
  onError: (message: string) => void;
  children: React.ReactNode;
};

export function Screen({
  screenRef,
  picture,
  settings,
  grid,
  onStageResize,
  onDropFile,
  onError,
  children,
}: ScreenProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const { width, height, columns, rows } = grid;

  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) => {
      const { width, height } = contentRect;
      if (width > 0 && height > 0) onStageResize({ width, height });
    });
    observer.observe(stageRef.current!);
    return () => observer.disconnect();
  }, [onStageResize]);

  useEffect(() => {
    try {
      const { fontFamily } = courierPrime.style;
      const screen = new AsciiScreen(canvasRef.current!, fontFamily);
      screenRef.current = screen;
      return () => screen.stop();
    } catch (error) {
      console.error("Failed to start ASCII Vision:", error);
      onError("This browser can't draw the picture");
    }
  }, [screenRef, onError]);

  useEffect(() => {
    screenRef.current?.show({
      picture,
      settings,
      width,
      height,
      columns,
      rows,
    });
  }, [screenRef, picture, settings, width, height, columns, rows]);

  const disturb = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    screenRef.current?.disturb(
      (event.clientX - box.x) / box.width,
      (event.clientY - box.y) / box.height,
    );
  };

  return (
    <div
      className={styles.screen}
      data-dragging={isDragging || undefined}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragging(false);
        const file = event.dataTransfer.files[0];
        if (file) onDropFile(file);
      }}
    >
      <div ref={stageRef} className={styles.stage}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`${picture?.kind ?? "Spinning donut"} drawn in characters`}
          onPointerDown={disturb}
          onPointerMove={disturb}
          style={{ width, height }}
        />
      </div>
      {children}
    </div>
  );
}
