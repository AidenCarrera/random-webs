import {
  DISCOVERIES,
  DISCOVERY_IDS,
  type DiscoveryId,
} from "../lib/discoveries";
import styles from "../styles.module.css";
import { Swatch } from "./swatch";

/** Reactions that were found, and hints for the rest. */
export function Notebook({ found }: { found: DiscoveryId[] }) {
  return (
    <ul className={styles.notebook}>
      {DISCOVERY_IDS.map((id) => {
        const { title, hint, recipe } = DISCOVERIES[id];
        const isFound = found.includes(id);
        return (
          <li key={id} data-found={isFound || undefined}>
            <span aria-hidden="true">
              {recipe.map((material, index) =>
                isFound ? (
                  <Swatch key={index} tool={material} />
                ) : (
                  <i key={index} />
                ),
              )}
            </span>
            <strong>{isFound ? title : "Not found yet"}</strong>
            {hint}
          </li>
        );
      })}
    </ul>
  );
}
