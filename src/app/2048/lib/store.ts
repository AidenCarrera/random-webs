import { BOARD_SIZE, DROPS, type Tile } from "./game";

const STORAGE_KEY = "2048:game";

export type GameState = {
  tiles: Tile[];
  /** The value of the tile in your hand. */
  held: number;
  /** How many tiles you've dropped. */
  placed: number;
  /** The smallest top tile you got the computer stuck with. */
  record: { top: number; placed: number } | null;
  isMuted: boolean;
};

export const SERVER_STATE: GameState = {
  tiles: [],
  held: DROPS[0],
  placed: 0,
  record: null,
  isMuted: false,
};

const isIndex = (value: unknown) =>
  Number.isInteger(value) && Number(value) >= 0 && Number(value) < BOARD_SIZE;

const isTileValue = (value: unknown) =>
  typeof value === "number" && value >= 2 && Number.isInteger(Math.log2(value));

const isSavedTile = (tile: Partial<Tile> | null) =>
  typeof tile?.id === "number" &&
  isTileValue(tile.value) &&
  isIndex(tile.row) &&
  isIndex(tile.col);

function loadGame(): GameState {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    const { tiles, held, placed, record, isMuted } = saved ?? {};
    const isUsable =
      Array.isArray(tiles) &&
      tiles.every(isSavedTile) &&
      Number.isInteger(placed);
    const hasRecord =
      isTileValue(record?.top) && Number.isInteger(record.placed);
    return {
      tiles: isUsable
        ? tiles.map(({ id, value, row, col }: Tile) => ({
            id,
            value,
            row,
            col,
          }))
        : [],
      held: DROPS.includes(held) ? held : DROPS[0],
      placed: isUsable ? placed : 0,
      record: hasRecord ? { top: record.top, placed: record.placed } : null,
      isMuted: isMuted === true,
    };
  } catch {
    // Malformed or blocked storage starts a fresh game.
    return SERVER_STATE;
  }
}

// The game lives outside React so it survives reloads and page visits.
const listeners = new Set<() => void>();
let current: GameState | undefined;

export const store = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  get: () => (current ??= loadGame()),
  set(change: Partial<GameState>) {
    current = { ...store.get(), ...change };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch {
      // Storage can be full or disabled. The game still plays.
    }
    listeners.forEach((listener) => listener());
  },
};
