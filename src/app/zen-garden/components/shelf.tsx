import { Shuffle } from "lucide-react";

import { ITEMS, SHELVES, type ItemKind, type ShelfName } from "../lib/items";
import styles from "../styles.module.css";

const SHELF_NAMES = Object.keys(SHELVES) as ShelfName[];

type ShelfProps = {
  kinds: ItemKind[];
  onKinds: (kinds: ItemKind[]) => void;
  getPortrait: (kind: ItemKind) => string;
  children: React.ReactNode;
};

/** Everything that can be placed in the garden. */
export function Shelf({ kinds, onKinds, getPortrait, children }: ShelfProps) {
  const name = SHELF_NAMES.find((shelf) => SHELVES[shelf].includes(kinds[0]))!;
  const shelf = SHELVES[name];
  const isMixed = kinds.length > 1;

  const open = (next: ShelfName) =>
    onKinds(isMixed ? SHELVES[next] : [SHELVES[next][0]]);

  return (
    <>
      <div className={styles.options}>
        <div role="group" aria-label="Shelf" className={styles.tabs}>
          {SHELF_NAMES.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === name}
              onClick={() => open(option)}
            >
              {option}
            </button>
          ))}
        </div>
        {children}
      </div>
      <div key={name} role="group" aria-label={name} className={styles.shelf}>
        <button
          type="button"
          title="A bit of everything"
          aria-label="A bit of everything"
          aria-pressed={isMixed}
          onClick={() => onKinds(shelf)}
        >
          <Shuffle />
        </button>
        {shelf.map((kind) => (
          <button
            key={kind}
            type="button"
            title={ITEMS[kind].name}
            aria-label={ITEMS[kind].name}
            aria-pressed={!isMixed && kinds[0] === kind}
            onClick={() => onKinds([kind])}
          >
            {/* The picture was drawn just now, so there is nothing to optimize. */}
            {/* oxlint-disable-next-line nextjs/no-img-element */}
            <img src={getPortrait(kind)} alt="" draggable={false} />
          </button>
        ))}
      </div>
    </>
  );
}
