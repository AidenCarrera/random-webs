import {
  ChevronsUp,
  ChevronUp,
  Crown,
  Gem,
  MousePointer2,
  Sparkle,
  Star,
} from "lucide-react";

import { getClimb, TARGETS, TIERS, type Mode } from "../lib/modes";
import styles from "../styles.module.css";
import { Panel } from "./panel";

/** One for each tier, ending with the site's own cursor. */
const ICONS = [ChevronUp, ChevronsUp, Star, Sparkle, Gem, Crown, MousePointer2];

type MilestonesProps = {
  mode: Mode;
  /** The best run so far, or the current one once it's ahead. */
  clicks: number;
};

/** Small versions of the big button, whose rings fill one after the other. */
export function Milestones({ mode, clicks }: MilestonesProps) {
  const climb = getClimb(mode, clicks);

  return (
    <Panel title="Milestones" className="lg:row-span-2 lg:min-h-0">
      <ol className={styles.badges}>
        {TIERS.map(({ name, color }, index) => {
          const isReached = climb >= index + 1;
          const Icon = ICONS[index];

          return (
            <li
              key={name}
              data-reached={isReached || undefined}
              style={
                {
                  "--tier": color,
                  "--fill": Math.min(1, Math.max(0, climb - index)),
                } as React.CSSProperties
              }
            >
              <span aria-hidden="true" className={styles.badge}>
                <svg viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="47" />
                  <circle cx="50" cy="50" r="47" pathLength="1" />
                </svg>
                <Icon />
              </span>
              <span>{name}</span>
              <small>
                {TARGETS[mode][index]} clicks
                <span className="sr-only">
                  {isReached ? ", unlocked" : ", locked"}
                </span>
              </small>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}
