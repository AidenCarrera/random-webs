export const GRID_SIZES = ["3×3", "4×4", "5×5", "6×6"] as const;
export type GridSize = (typeof GRID_SIZES)[number];

export const getColumns = (gridSize: GridSize) => Number(gridSize[0]);

/** One row of keys for each row of pads. */
const KEY_ROWS = ["123456", "QWERTY", "ASDFGH", "ZXCVBN", "7890-=", "UIOP[]"];

/** The key that plays each pad. */
export const getPadKeys = (columns: number) =>
  KEY_ROWS.slice(0, columns).flatMap((row) => row.slice(0, columns).split(""));

const SYMBOL_CODES: Record<string, string> = {
  Minus: "-",
  Equal: "=",
  BracketLeft: "[",
  BracketRight: "]",
};

/**
 * The label for a key's code. Codes stay in place on every keyboard layout,
 * unlike letters.
 */
export const getKeyLabel = (code: string) =>
  SYMBOL_CODES[code] ?? code.replace(/^(Key|Digit)/, "");

/** A pointer id, or the code of a key. */
type Source = number | string;

export type Pads = {
  /** The pad under each finger, mouse, or key that is down. */
  touched: ReadonlyMap<Source, number>;
  /** Pads that play on after release, or null while Hold is off. */
  latched: readonly number[] | null;
};

export type PadsAction =
  | { type: "press"; source: Source; pad: number }
  | { type: "release"; source: Source }
  | { type: "toggle-hold" }
  | { type: "clear" };

export const NO_PADS: Pads = { touched: new Map(), latched: null };

export const getHeldPads = ({ touched, latched }: Pads) =>
  latched ?? [...new Set(touched.values())];

export function padsReducer(pads: Pads, action: PadsAction): Pads {
  const { touched, latched } = pads;

  switch (action.type) {
    case "press": {
      const { source, pad } = action;
      if (touched.get(source) === pad) return pads;

      return {
        touched: new Map(touched).set(source, pad),
        latched:
          latched &&
          (latched.includes(pad)
            ? latched.filter((other) => other !== pad)
            : [...latched, pad]),
      };
    }
    case "release": {
      if (!touched.has(action.source)) return pads;

      const remaining = new Map(touched);
      remaining.delete(action.source);
      return { ...pads, touched: remaining };
    }
    case "toggle-hold":
      return { ...pads, latched: latched ? null : getHeldPads(pads) };
    case "clear":
      return { ...NO_PADS, latched: latched && [] };
  }
}
