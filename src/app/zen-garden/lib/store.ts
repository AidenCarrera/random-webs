import {
  GARDEN_SIZE,
  type Garden,
  type Item,
  type Mark,
  type Point,
} from "./garden";
import { isItemKind, ITEMS } from "./items";
import { DEFAULT_LOOK, SANDS, WEATHERS, type Look } from "./look";
import { STARTER } from "./presets";

const STORAGE_KEY = "zen-garden";
const HISTORY_LIMIT = 200;

type Saved = { garden: Garden; look: Look };
/** A garden to go back to, with its look if that changed along with it. */
type Step = { garden: Garden; look?: Look };
type State = Saved & { past: Step[]; future: Step[] };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isWithin = (value: unknown, low: number, high: number) =>
  typeof value === "number" && value >= low && value <= high;

const isPlace = (value: unknown) => isWithin(value, -GARDEN_SIZE, GARDEN_SIZE);

const isPoint = (value: unknown): value is Point =>
  Array.isArray(value) && value.length === 2 && value.every(isPlace);

const isItem = (value: unknown): value is Item =>
  isRecord(value) &&
  typeof value.id === "string" &&
  isItemKind(value.kind) &&
  isPlace(value.x) &&
  isPlace(value.z) &&
  Number.isFinite(value.turn) &&
  isWithin(value.size, 0.1, 3);

function isMark(value: unknown): value is Mark {
  if (!isRecord(value) || !isWithin(value.width, 0.1, GARDEN_SIZE))
    return false;
  if (value.kind === "ring") {
    return isPoint(value.center) && isWithin(value.radius, 0, GARDEN_SIZE * 2);
  }
  return (
    ["rake", "water", "smooth"].includes(String(value.kind)) &&
    Array.isArray(value.points) &&
    value.points.length >= (value.kind === "rake" ? 2 : 1) &&
    value.points.every(isPoint)
  );
}

function isLook(value: unknown): value is Look {
  return (
    isRecord(value) &&
    Object.hasOwn(SANDS, String(value.sand)) &&
    WEATHERS.some((weather) => weather === value.weather) &&
    isWithin(value.hour, 0, 1)
  );
}

/** Reads a saved garden, and throws when it isn't one. */
export function parseGarden(text: string): Saved {
  const { garden, look }: Partial<Saved> = JSON.parse(text);
  if (
    !Array.isArray(garden?.items) ||
    !Array.isArray(garden.marks) ||
    !garden.items.every(isItem) ||
    new Set(garden.items.map(({ id }) => id)).size < garden.items.length ||
    !garden.marks.every(isMark) ||
    !isLook(look)
  ) {
    throw new Error("Not a garden");
  }
  return { garden, look };
}

/** Three decimals are finer than a grain of sand. */
export const formatGarden = ({ garden, look }: Saved) =>
  JSON.stringify({ garden, look }, (_, value: unknown) =>
    typeof value === "number" ? Math.round(value * 1000) / 1000 : value,
  );

const EMPTY: State = {
  garden: { items: [], marks: [] },
  look: DEFAULT_LOOK,
  past: [],
  future: [],
};

function load(): State {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return { ...EMPTY, ...parseGarden(saved) };
  } catch {
    // Storage is blocked, or what it holds can't be read.
  }
  return { ...EMPTY, garden: STARTER };
}

const listeners = new Set<() => void>();
let state: State | undefined;

function set(change: Partial<State>) {
  state = { ...gardenStore.get(), ...change };
  try {
    localStorage.setItem(STORAGE_KEY, formatGarden(state));
  } catch {
    // Storage is full or blocked. The garden lasts until a reload.
  }
  listeners.forEach((listener) => listener());
}

/** The garden, which survives a reload, and its history, which doesn't. */
export const gardenStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  get: () => (state ??= load()),
  getServer: () => EMPTY,
  change(garden: Garden, look?: Look) {
    const { past, ...before } = gardenStore.get();
    const isSame =
      garden.items === before.garden.items &&
      garden.marks === before.garden.marks;
    if (isSame && (!look || look === before.look)) return;
    const step = { garden: before.garden, look: look && before.look };
    set({
      past: [...past, step].slice(-HISTORY_LIMIT),
      garden,
      look: look ?? before.look,
      future: [],
    });
  },
  /** Takes away all marks, and whatever needs water with them. */
  flatten() {
    const { items } = gardenStore.get().garden;
    gardenStore.change({
      items: items.filter(({ kind }) => !ITEMS[kind].floats),
      marks: [],
    });
  },
  setLook(change: Partial<Look>) {
    set({ look: { ...gardenStore.get().look, ...change } });
  },
  open({ garden, look }: Saved) {
    gardenStore.change(garden, look);
  },
  /** Back to how everything was at first. */
  reset() {
    gardenStore.change(STARTER, DEFAULT_LOOK);
  },
  undo() {
    const { past, garden, look, future } = gardenStore.get();
    const step = past.at(-1);
    if (!step) return;
    set({
      past: past.slice(0, -1),
      garden: step.garden,
      look: step.look ?? look,
      future: [{ garden, look: step.look && look }, ...future],
    });
  },
  redo() {
    const { past, garden, look, future } = gardenStore.get();
    const [step, ...rest] = future;
    if (!step) return;
    set({
      past: [...past, { garden, look: step.look && look }],
      garden: step.garden,
      look: step.look ?? look,
      future: rest,
    });
  },
};
