import { Plus } from "lucide-react";

import { useCentered } from "../hooks/use-centered";
import { STAR_ID } from "../lib/shots";
import type { Stage } from "../lib/stage";
import { STARS } from "../lib/stars";
import { MAX_PLANETS, type System } from "../lib/system";
import styles from "../styles.module.css";
import { Marble } from "./marble";
import { StarBall } from "./star-ball";

type RailProps = {
  stage: Stage | null;
  system: System;
  selectedId: string | null;
  onVisit: (id: string) => void;
  onAdd: () => void;
};

/** The star and its planets, in order, as a way to get to each of them. */
export function Rail({ stage, system, selectedId, onVisit, onAdd }: RailProps) {
  const listRef = useCentered<HTMLElement>(selectedId);
  const planets = system.planets.toSorted((a, b) => a.distance - b.distance);
  const stops = [
    {
      id: STAR_ID,
      name: STARS[system.star].name,
      ball: <StarBall star={system.star} />,
    },
    ...planets.map((planet) => ({
      id: planet.id,
      name: planet.name || "Unnamed",
      ball: <Marble {...planet} stage={stage} className="size-9.5" />,
    })),
  ];

  return (
    <div className="flex max-w-full min-w-0 items-center gap-2 lg:mx-auto">
      <nav
        ref={listRef}
        aria-label="Star and planets"
        className={`${styles.rail} relative flex min-w-0 items-center overflow-x-auto px-3 pt-6 pb-2`}
      >
        {stops.map(({ id, name, ball }) => (
          <button
            key={id}
            type="button"
            aria-label={name}
            aria-current={id === selectedId || undefined}
            onClick={() => onVisit(id)}
            className="group relative grid size-12 shrink-0 place-items-center rounded-full transition-[scale] duration-300 aria-current:scale-120 pointer-fine:not-aria-current:hover:scale-110"
          >
            {ball}
            <span className="pointer-events-none absolute -top-5 hidden text-[0.8125rem] font-medium whitespace-nowrap text-shadow-[0_0_6px_#000] pointer-fine:group-hover:block">
              {name}
            </span>
          </button>
        ))}
      </nav>
      {planets.length < MAX_PLANETS && (
        <button
          type="button"
          onClick={onAdd}
          className="mt-4 flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-white/12 px-3 text-[0.9375rem] font-medium transition-colors hover:bg-white/22 md:pr-4.5"
        >
          <Plus aria-hidden="true" className="size-5" />
          <span className="max-md:sr-only">New planet</span>
        </button>
      )}
    </div>
  );
}
