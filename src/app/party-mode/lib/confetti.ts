import confetti, { type Options } from "canvas-confetti";

import { randomBetween } from "./random";
import type { Theme } from "./themes";

function fire(options: Options) {
  void confetti({ disableForReducedMotion: true, ...options });
}

const toOrigin = (x: number, y: number) => ({
  x: x / window.innerWidth,
  y: y / window.innerHeight,
});

export function burst(x: number, y: number, { colors }: Theme) {
  fire({
    particleCount: 70,
    spread: 100,
    startVelocity: 32,
    origin: toOrigin(x, y),
    colors,
  });
}

/** Shatters an emoji into smaller copies of itself. */
export function shatter(x: number, y: number, emoji: string) {
  const scalar = 2.2;
  fire({
    particleCount: 9,
    spread: 360,
    startVelocity: 16,
    ticks: 70,
    origin: toOrigin(x, y),
    shapes: [confetti.shapeFromText({ text: emoji, scalar })],
    scalar,
  });
}

/** One beat's worth of confetti. Each level adds to the one before. */
export function shower(level: number, { colors }: Theme) {
  for (const left of [0.1, 0.7]) {
    fire({
      particleCount: 35,
      spread: 360,
      startVelocity: 30,
      ticks: 60,
      origin: { x: randomBetween(left, left + 0.2), y: Math.random() - 0.2 },
      colors,
    });
  }

  if (level >= 2) {
    for (const [x, angle] of [
      [0, 60],
      [1, 120],
    ]) {
      fire({
        particleCount: 14,
        angle,
        spread: 50,
        startVelocity: 65,
        origin: { x, y: 0.85 },
        colors,
      });
    }
  }

  if (level >= 3) {
    fire({
      particleCount: 60,
      spread: 360,
      startVelocity: 24,
      gravity: 0.6,
      ticks: 90,
      shapes: ["star"],
      origin: { x: randomBetween(0.15, 0.85), y: randomBetween(0.1, 0.45) },
      colors,
    });
  }
}
