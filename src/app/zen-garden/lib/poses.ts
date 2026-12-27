import { MathUtils, Vector3 } from "three";

import { isWater, type Item, type Mark } from "./garden";

const { lerp } = MathUtils;

const TURN = Math.PI * 2;
const KNOCK_SECONDS = 7.5;
/** Seconds into each round. */
const PIPE_TIPS = 5.9;
const PIPE_RETURNS = 6.7;
const TIP_SECONDS = 0.45;
const PIPE_TIPPED = -0.45;

/** Where the pipe of a bamboo fountain hangs, and how it leans while it fills. */
export const PIPE_SPOT = new Vector3(-0.32, 0.52, 0);
export const PIPE_LEAN = 0.32;

type Pose = {
  x: number;
  y: number;
  z: number;
  turn: number;
};

/** Spreads things out in time, so they don't move in step. */
function getPhase({ id }: Item) {
  let phase = 0;
  for (const letter of id) {
    phase = (phase * 31 + letter.charCodeAt(0)) % 997;
  }
  return phase;
}

/** Around an oval, facing where it's going. Turning the item turns the oval. */
function circle(item: Item, time: number, reach: number, speed: number) {
  const angle = time * speed + getPhase(item);
  const wide = reach * (0.8 + 0.2 * Math.sin(angle * 0.31));
  const long = reach * 0.7;
  const [x, z] = [Math.cos(angle) * wide, Math.sin(angle) * long];
  const [cos, sin] = [Math.cos(item.turn), Math.sin(item.turn)];
  return {
    x: item.x + x * cos + z * sin,
    z: item.z - x * sin + z * cos,
    turn:
      item.turn + Math.atan2(-Math.sin(angle) * wide, Math.cos(angle) * long),
  };
}

/** Where something is right now. Animals roam up to `reach` away. */
export function getPose(item: Item, time: number, reach: number): Pose {
  const phase = getPhase(item);
  const still: Pose = { x: item.x, y: 0, z: item.z, turn: item.turn };

  switch (item.kind) {
    case "koi":
      return { ...still, ...circle(item, time, reach, 0.45) };
    case "duck": {
      const bob = Math.sin(time * 1.6 + phase) * 0.012;
      return { ...still, ...circle(item, time, reach, 0.16), y: bob };
    }
    case "lotus":
      return { ...still, y: Math.sin(time * 1.1 + phase) * 0.008 };
    case "butterfly":
      return {
        ...still,
        ...circle(item, time, 0.9, 0.55),
        y:
          0.85 +
          Math.sin(time * 1.3 + phase) * 0.22 +
          Math.sin(time * 3.1) * 0.05,
      };
    case "turtle":
      return { ...still, ...circle(item, time, 0.5, 0.07) };
    case "frog": {
      const hop = (time + phase) % 6;
      return {
        ...still,
        y: hop < 0.45 ? Math.sin((hop / 0.45) * Math.PI) * 0.26 : 0,
      };
    }
    case "crane":
      return {
        ...still,
        turn: item.turn + Math.sin(time * 0.35 + phase) * 0.18,
      };
    default:
      return still;
  }
}

/** How far something can swim from its spot without hitting the shore. */
export function getSwimReach(marks: Mark[], { x, z }: Item) {
  const isClear = (reach: number) =>
    Array.from({ length: 10 }, (_, index) => (index / 10) * TURN).every(
      (angle) =>
        isWater(marks, [
          x + Math.cos(angle) * reach,
          z + Math.sin(angle) * reach,
        ]),
    );
  let reach = 0;
  while (reach < 1.6 && isClear(reach + 0.4)) reach += 0.2;
  return reach;
}

/** The pipe of a bamboo fountain fills up, tips over, and knocks. */
export function getPipe(item: Item, time: number) {
  const total = time + getPhase(item);
  const seconds = total % KNOCK_SECONDS;
  const knocks = Math.floor((total + TIP_SECONDS) / KNOCK_SECONDS);
  let lean = PIPE_LEAN;
  if (seconds < 0.3) lean -= Math.sin((seconds / 0.3) * Math.PI) * 0.07;
  else if (seconds > PIPE_RETURNS) {
    const part = Math.min((seconds - PIPE_RETURNS) / 0.35, 1);
    lean = lerp(PIPE_TIPPED, PIPE_LEAN, part ** 2);
  } else if (seconds > PIPE_TIPS) {
    const part = Math.min((seconds - PIPE_TIPS) / TIP_SECONDS, 1);
    lean = lerp(PIPE_LEAN, PIPE_TIPPED, part ** 2);
  }
  return { lean, knocks };
}
