"use client";

import localFont from "next/font/local";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { Terminal } from "./components/terminal";
import { SOURCE_CODE } from "./data/source-code";
import { Rain } from "./lib/rain";

const jetBrainsMono = localFont({
  src: "../../../public/fonts/jetbrains-mono-variable-latin.woff2",
  weight: "100 800",
});

const CHARS_PER_KEY = 6;
const IGNORED_KEYS = /^(Escape|Tab|F\d+)$/;

const isOnButton = (target: EventTarget | null) =>
  target instanceof Element && target.closest("button") !== null;

export default function MatrixRain() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rainRef = useRef<Rain>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [typedCount, setTypedCount] = useState(0);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;

    const rain = new Rain(ctx, jetBrainsMono.style.fontFamily);
    rainRef.current = rain;

    const resize = () => rain.resize(window.innerWidth, window.innerHeight);
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  useEffect(() => {
    if (!isPlaying) return;

    let lastTime = performance.now();
    const loop = (time: number) => {
      // Capped so the rain doesn't jump after the tab was in the background.
      const seconds = Math.min(0.1, Math.max(0, time - lastTime) / 1000);
      lastTime = time;
      rainRef.current?.advance(seconds);
      animation = requestAnimationFrame(loop);
    };
    let animation = requestAnimationFrame(loop);

    return () => cancelAnimationFrame(animation);
  }, [isPlaying]);

  const type = () => {
    rainRef.current?.excite();
    setTypedCount((count) =>
      Math.min(SOURCE_CODE.length, count + CHARS_PER_KEY),
    );
  };

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (IGNORED_KEYS.test(event.key)) return;

    const pressesButton = event.key === "Enter" || event.key === " ";
    if (pressesButton && isOnButton(event.target)) return;

    event.preventDefault();
    type();
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <main
      onPointerDown={(event) => {
        if (!isOnButton(event.target)) type();
      }}
      className={`${jetBrainsMono.className} fixed inset-0 flex touch-manipulation items-center justify-center bg-black px-4 select-none`}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 size-full"
      />

      <h1 className="sr-only">Matrix Rain</h1>
      <Terminal
        typedCount={typedCount}
        isPlaying={isPlaying}
        onTogglePlaying={() => setIsPlaying(!isPlaying)}
        onReset={() => setTypedCount(0)}
      />
    </main>
  );
}
