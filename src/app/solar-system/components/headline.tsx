import { ChevronDown, ChevronLeft } from "lucide-react";
import { Fragment } from "react";

import {
  formatDays,
  formatLight,
  formatNumber,
  formatSuns,
} from "../lib/format";
import { getYear } from "../lib/orbit";
import { FACTS } from "../lib/presets";
import { STAR_ID } from "../lib/shots";
import { STARS } from "../lib/stars";
import { getZone, type System } from "../lib/system";

const BUTTON =
  "h-11 rounded-full px-5 text-[0.9375rem] font-medium transition-colors";
const TITLE =
  "text-[clamp(2.25rem,1.6rem+2.6vw,4rem)] leading-none font-medium tracking-tight";

const EARTH_WIDTH = 12_742;

type HeadlineProps = {
  system: System;
  selectedId: string | null;
  isMenuOpen: boolean;
  isTouring: boolean;
  isEditing: boolean;
  onMenu: () => void;
  onLeave: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

/** Says where you are, and what there is to know about it. */
export function Headline({
  system,
  selectedId,
  isMenuOpen,
  isTouring,
  isEditing,
  onMenu,
  onLeave,
  onEdit,
  onDelete,
}: HeadlineProps) {
  const planet = system.planets.find(({ id }) => id === selectedId);
  const isStar = selectedId === STAR_ID;
  if (!planet && !isStar) {
    const count = system.planets.length;
    return (
      <div key="system" className="animate-fade-in">
        <h1>
          <button
            type="button"
            aria-expanded={isMenuOpen}
            onClick={onMenu}
            className={`${TITLE} flex items-center gap-2 text-left`}
          >
            {system.name || "Unnamed"}
            <ChevronDown
              aria-hidden="true"
              className={`mt-1 size-7 text-white/60 transition-transform ${isMenuOpen ? "rotate-180" : ""}`}
            />
          </button>
        </h1>
        <p className="mt-2 text-white/70">
          {count === 0
            ? "Nothing here yet"
            : `${count} planet${count === 1 ? "" : "s"}`}
        </p>
      </div>
    );
  }

  const zone = getZone(system);
  const star = STARS[system.star];
  const facts = planet
    ? [
        ["Year", formatDays(getYear(planet.distance, system.mass))],
        ["Light", formatLight(system.light / planet.distance ** 2)],
        ["Width", `${formatNumber(planet.size * EARTH_WIDTH)} km`],
      ]
    : [
        ["Mass", formatSuns(system.mass)],
        ["Light", formatSuns(system.light)],
      ];
  const isMild =
    planet && zone && planet.distance > zone.from && planet.distance < zone.to;
  let about = isMild ? "In the zone where water stays liquid." : null;
  if (planet && Object.hasOwn(FACTS, planet.name)) about = FACTS[planet.name];

  return (
    <div key={selectedId} className="animate-fade-in">
      {!isTouring && (
        <button
          type="button"
          onClick={onLeave}
          className="-ml-1.5 flex h-9 items-center gap-0.5 pr-3 text-[0.9375rem] text-white/75 transition-colors hover:text-white"
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
          {system.name || "Unnamed"}
        </button>
      )}
      <h1 className={TITLE}>{planet ? planet.name || "Unnamed" : star.name}</h1>
      <dl className="mt-3 [@media(max-height:30rem)]:hidden grid w-fit grid-cols-[auto_auto] gap-x-4 gap-y-0.5 tabular-nums">
        {facts.map(([label, value]) => (
          <Fragment key={label}>
            <dt className="text-white/60">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </Fragment>
        ))}
      </dl>
      {about && !isEditing && (
        <p className="mt-3 [@media(max-height:30rem)]:hidden max-w-64 text-[0.9375rem] leading-snug text-white/80 text-pretty">
          {about}
        </p>
      )}
      {!isTouring && !isEditing && (
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onEdit}
            className={`${BUTTON} bg-white text-black hover:bg-white/85`}
          >
            Customize
          </button>
          {planet && (
            <button
              type="button"
              onClick={onDelete}
              className={`${BUTTON} bg-white/12 hover:bg-white/22`}
            >
              Delete
            </button>
          )}
        </div>
      )}
    </div>
  );
}
