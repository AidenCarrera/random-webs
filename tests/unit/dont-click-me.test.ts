import { describe, expect, it } from "vitest";

import { Runner } from "../../src/app/dont-click-me/lib/runner";

const ROOM = { width: 1400, height: 740 };
const SIZE = { width: 250, height: 58 };
const FRAME = 1 / 60;
const REACTION_FRAMES = 11;
const HAND_SPEED = 1800;

/** Chases it like a person would: a bit late, and not infinitely fast. */
function chase() {
  const runner = new Runner(SIZE, ROOM);
  const hand = { x: 700, y: 700 };
  const seen: { x: number; y: number }[] = [];
  let framesOnButton = 0;

  for (let frame = 0; frame < 60 * 60; frame++) {
    runner.step(FRAME, ROOM, hand);
    const { x, y } = runner.position;
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x).toBeLessThanOrEqual(ROOM.width - SIZE.width);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y).toBeLessThanOrEqual(ROOM.height - SIZE.height);

    seen.push({ x: x + SIZE.width / 2, y: y + SIZE.height / 2 });
    const target = seen[Math.max(0, frame - REACTION_FRAMES)];
    const distance = Math.hypot(target.x - hand.x, target.y - hand.y) || 1;
    const reach = Math.min(distance, HAND_SPEED * FRAME) / distance;
    hand.x += (target.x - hand.x) * reach;
    hand.y += (target.y - hand.y) * reach;

    const isOnButton =
      Math.abs(hand.x - seen[frame].x) < SIZE.width / 2 &&
      Math.abs(hand.y - seen[frame].y) < SIZE.height / 2;
    framesOnButton = isOnButton ? framesOnButton + 1 : 0;
    if (framesOnButton > 6) return frame / 60;
  }
  return Infinity;
}

describe("Runner", () => {
  it("puts up a fight, but tires in the end", () => {
    const times = Array.from({ length: 40 }, chase).sort((a, b) => a - b);
    expect(times[20]).toBeGreaterThan(3);
    expect(times[39]).toBeLessThan(20);
  });
});
