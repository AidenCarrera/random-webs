import { Dices } from "lucide-react";

import { useCentered } from "../hooks/use-centered";
import { formatNumber } from "../lib/format";
import { isInvented, LOOK_NAMES, LOOKS } from "../lib/looks";
import { inventSeed } from "../lib/presets";
import type { Stage } from "../lib/stage";
import { getZone, LIMITS, type Planet, type System } from "../lib/system";
import styles from "../styles.module.css";
import { Marble } from "./marble";
import { Panel, PANEL_BUTTON, Switch } from "./panel";
import { Slider } from "./slider";

export type EditorTab = "planet" | "orbit";

const MOON_COUNTS = Array.from({ length: LIMITS.moons.max + 1 }, (_, i) => i);

type Range = { min: number; max: number };

/** Spreads out a slider so that each step multiplies the value. */
const toPlace = (value: number, { min, max }: Range) =>
  (Math.log(value / min) / Math.log(max / min)) * 100;
const fromPlace = (place: number, { min, max }: Range) =>
  min * (max / min) ** (place / 100);

type PlanetEditorProps = {
  stage: Stage | null;
  system: System;
  planet: Planet;
  tab: EditorTab;
  onTab: (tab: EditorTab) => void;
  onChange: (change: Partial<Planet>) => void;
  onReshape: (change: Pick<Partial<Planet>, "distance" | "stretch">) => void;
  onDone: () => void;
};

export function PlanetEditor(props: PlanetEditorProps) {
  const { planet, tab, onTab, onChange, onDone } = props;
  return (
    <Panel label={`Customize ${planet.name}`}>
      <div className="flex items-center gap-2">
        <input
          type="text"
          aria-label="Name"
          value={planet.name}
          maxLength={24}
          autoComplete="off"
          onChange={(event) => onChange({ name: event.target.value })}
          className="h-11 min-w-0 flex-1 rounded-full bg-white/10 px-4.5 text-base font-medium outline-offset-0 focus:bg-white/16"
        />
        <button
          type="button"
          onClick={onDone}
          className={`${PANEL_BUTTON} bg-white text-black hover:bg-white/85`}
        >
          Done
        </button>
      </div>

      <div className="mt-3 flex gap-5 border-b border-white/12" role="tablist">
        {(["planet", "orbit"] as const).map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={tab === name}
            onClick={() => onTab(name)}
            className="-mb-px h-10 border-b-2 border-transparent px-0.5 font-medium text-white/60 capitalize transition-colors hover:text-white aria-selected:border-(--star) aria-selected:text-white"
          >
            {name}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="pt-3">
        {tab === "planet" ? <LookTab {...props} /> : <OrbitTab {...props} />}
      </div>
    </Panel>
  );
}

function LookTab({ stage, planet, onChange }: PlanetEditorProps) {
  const { look, hue, seed, size, hasRings, moons } = planet;
  const looksRef = useCentered<HTMLDivElement>(look);
  return (
    <>
      <div className="flex items-center gap-1.5">
        <div
          ref={looksRef}
          role="group"
          aria-label="Surface"
          className={`${styles.rail} relative -ml-4 flex min-w-0 flex-1 overflow-x-auto pl-3 md:-ml-1 md:grid md:grid-cols-7 md:pl-0`}
        >
          {LOOK_NAMES.map((name) => (
            <button
              key={name}
              type="button"
              title={LOOKS[name].name}
              aria-label={LOOKS[name].name}
              aria-pressed={name === look}
              onClick={() => onChange({ look: name })}
              className="grid shrink-0 place-items-center rounded-full border-2 border-transparent p-1.5 transition-colors hover:border-white/30 aria-pressed:border-white md:p-1"
            >
              <Marble
                stage={stage}
                look={name}
                hue={0}
                seed={name === look ? seed : 1}
                hasRings={false}
                className="size-9 md:size-6.5"
              />
            </button>
          ))}
        </div>
        <button
          type="button"
          title="Shuffle the surface"
          aria-label="Shuffle the surface"
          disabled={!isInvented(look)}
          onClick={() => onChange({ seed: inventSeed() })}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-white/12 transition-[background,opacity] hover:bg-white/22 disabled:opacity-30"
        >
          <Dices aria-hidden="true" className="size-5" />
        </button>
      </div>

      <Slider
        label="Color"
        text={hue === 0 ? "Natural" : ""}
        value={hue}
        min={-180}
        max={180}
        step={5}
        onChange={(next) => onChange({ hue: next })}
        track={<span className={styles.rainbow} />}
      />
      <Slider
        label="Size"
        text={`${formatNumber(size)}× Earth`}
        value={toPlace(size, LIMITS.size)}
        step={0.5}
        onChange={(next) => onChange({ size: fromPlace(next, LIMITS.size) })}
        track={
          <span
            className="absolute inset-x-0 -top-1.5 h-3.5 bg-white/30"
            style={{ clipPath: "polygon(0 45%, 100% 0, 100% 100%, 0 55%)" }}
          />
        }
      />

      <div className="flex h-11 items-center justify-between">
        <Switch
          label="Rings"
          isOn={hasRings}
          onChange={(next) => onChange({ hasRings: next })}
        />
        <div role="group" aria-label="Moons" className="flex items-center">
          <span className="mr-1.5 text-sm">Moons</span>
          {MOON_COUNTS.slice(1).map((count) => (
            <button
              key={count}
              type="button"
              aria-label={`${count} moon${count === 1 ? "" : "s"}`}
              aria-pressed={moons === count}
              // Pressing the last one again takes it away.
              onClick={() =>
                onChange({ moons: moons === count ? count - 1 : count })
              }
              className="group grid h-11 w-6 place-items-center"
            >
              <span
                className={`size-3.5 rounded-full border-2 border-white/70 transition-colors ${count <= moons ? "bg-white" : "group-hover:bg-white/30"}`}
              />
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

function OrbitTab({
  stage,
  system,
  planet,
  onChange,
  onReshape,
}: PlanetEditorProps) {
  const { spread, planets } = system;
  const range = {
    min: LIMITS.distance.min * spread,
    max: LIMITS.distance.max * spread,
  };
  const zone = getZone(system);
  const isInReach = zone && zone.to > range.min && zone.from < range.max;
  const toEdge = (distance: number) =>
    Math.min(100, Math.max(0, toPlace(distance, range)));

  return (
    <>
      <Slider
        label="Distance to the star"
        text={`${formatNumber(planet.distance)} AU`}
        value={toPlace(planet.distance, range)}
        step={0.2}
        onChange={(next) => onReshape({ distance: fromPlace(next, range) })}
        track={
          <>
            {isInReach && (
              <span
                className="absolute -inset-y-1.5 rounded-full bg-emerald-400/45"
                style={{
                  left: `${toEdge(zone.from)}%`,
                  right: `${100 - toEdge(zone.to)}%`,
                }}
              />
            )}
            {planets.map(({ id, distance }) => (
              <span
                key={id}
                className="absolute top-1/2 size-1.5 -translate-1/2 rounded-full bg-white/70"
                style={{ left: `${toPlace(distance, range)}%` }}
              />
            ))}
          </>
        }
        thumb={<Marble {...planet} stage={stage} className="size-6" />}
      />
      <Slider
        label="Stretch"
        text={planet.stretch < 0.005 ? "Circle" : planet.stretch.toFixed(2)}
        value={planet.stretch}
        {...LIMITS.stretch}
        step={0.01}
        onChange={(stretch) => onReshape({ stretch })}
      />
      <Slider
        label="Tilt"
        text={`${Math.round(planet.tilt)}°`}
        value={planet.tilt}
        {...LIMITS.tilt}
        onChange={(tilt) => onChange({ tilt })}
      />
      <p className="mt-1 text-sm text-white/65">
        {isInReach ? (
          <>
            Water stays liquid in the{" "}
            <span className="font-medium text-emerald-300">green zone</span>.
            You can also drag the planet.
          </>
        ) : (
          "No orbit here keeps water liquid. You can also drag the planet."
        )}
      </p>
    </>
  );
}
