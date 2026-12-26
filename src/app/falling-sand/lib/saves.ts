import { MATERIALS } from "./materials";
import type { Grid } from "./world";

export const CHECKPOINT_KEY = "random-webs:falling-sand:world";
export const LAST_WORLD_KEY = "falling-sand-last-world";

const MAX_CELLS = 400_000;

function encode(bytes: Uint8Array) {
  let text = "";
  // Too many arguments at once overflow the stack.
  for (let start = 0; start < bytes.length; start += 0x8000) {
    text += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }
  return btoa(text);
}

const decode = (text: string) =>
  Uint8Array.from(atob(text), (character) => character.charCodeAt(0));

export const serialize = ({ width, height, cells, life, shade }: Grid) =>
  JSON.stringify({
    version: 1,
    width,
    height,
    cells: encode(cells),
    life: encode(new Uint8Array(life.buffer)),
    shade: encode(shade),
  });

/** Throws when the save is damaged. */
export function parse(saved: string): Grid {
  const { version, width, height, ...layers } = JSON.parse(saved);
  const size = width * height;
  const isKnown =
    version === 1 &&
    Number.isInteger(width) &&
    Number.isInteger(height) &&
    width > 0 &&
    height > 0 &&
    size <= MAX_CELLS;
  if (!isKnown) throw new Error("This isn't a world that can be opened.");

  const cells = decode(layers.cells);
  const life = decode(layers.life);
  const shade = decode(layers.shade);
  const isComplete =
    cells.length === size && life.length === size * 2 && shade.length === size;
  if (!isComplete) throw new Error("Part of this world is missing.");
  if (cells.some((material) => material >= MATERIALS.length)) {
    throw new Error("This world has something unknown in it.");
  }
  return { width, height, cells, life: new Uint16Array(life.buffer), shade };
}

/** False when the browser has no room or doesn't allow it. */
export function save(key: string, grid: Grid) {
  try {
    localStorage.setItem(key, serialize(grid));
    return true;
  } catch {
    return false;
  }
}

/** Null when there is nothing usable. */
export function load(key: string) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? parse(saved) : null;
  } catch {
    return null;
  }
}
