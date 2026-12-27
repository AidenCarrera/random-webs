import { useEffect, useEffectEvent } from "react";

import type { useRun } from "../hooks/use-run";
import { getTier, type Mode } from "../lib/modes";
import { getCurrentCps, getDrain, getHeat, getPace, getRing } from "../lib/run";
import { ClickButton } from "./click-button";
import { PaceChart } from "./pace-chart";

const CHART_SECONDS = 10;
const LOW_RING = 0.25;

type ArenaProps = {
  mode: Mode;
  run: ReturnType<typeof useRun>;
  best: number;
  /** Whether the latest run set the record. */
  isRecord?: boolean;
};

function describe(lead: number) {
  if (lead === 0) return "Level with your best.";
  return `${Math.abs(lead)} ${lead > 0 ? "ahead of" : "behind"} your best.`;
}

export function Arena({ mode, run, best, isRecord }: ArenaProps) {
  const { isRunning, times, seconds, press, reset } = run;
  const count = times.length;
  const isSurvival = mode === "survival";
  const isFinished = !isRunning && count > 0;

  const ring = isRunning ? getRing(mode, times, seconds) : 1;
  const isLow = ring < LOW_RING;
  const cps = isFinished ? count / seconds : getCurrentCps(times, seconds);
  const time = isSurvival ? seconds : mode - seconds;
  const bestCps = isSurvival ? 0 : best / mode;
  const chartLength = isSurvival
    ? Math.max(CHART_SECONDS, Math.ceil(seconds))
    : mode;

  // Focused buttons handle the space bar themselves.
  const pressWithSpace = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== " " || event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    if (!event.repeat) press(event.timeStamp);
  });

  useEffect(() => {
    window.addEventListener("keydown", pressWithSpace);
    return () => window.removeEventListener("keydown", pressWithSpace);
  }, []);

  const getMessage = () => {
    if (isFinished) {
      const outcome = isRecord ? "New record!" : describe(count - best);
      const tier = getTier(mode, count);
      return tier ? `${outcome} ${tier.name}.` : outcome;
    }
    if (isSurvival) {
      return isRunning
        ? `Stay above ${getDrain(seconds).toFixed(1)} CPS`
        : "Every click refills the ring, which drains faster and faster.";
    }
    if (!isRunning) return "Click, tap, or press space.";
    return best > 0
      ? describe(Math.round(count - bestCps * seconds))
      : "Keep going!";
  };

  return (
    <section
      aria-label="Test"
      className="relative flex flex-col items-center justify-between gap-5 overflow-hidden rounded-2xl bg-[#162033] p-5 md:max-lg:col-span-2 lg:row-span-2 lg:p-6"
    >
      <dl className="grid w-full max-w-md grid-cols-3 text-center">
        <Stat label="CPS" value={cps.toFixed(1)} color="text-blue-400" />
        <Stat
          label="Time"
          value={time.toFixed(1)}
          color={isLow ? "text-amber-300" : "text-slate-100"}
        />
        <Stat label="Best" value={best || "–"} color="text-emerald-400" />
      </dl>

      <ClickButton
        label={isSurvival ? "Survival" : `${mode} seconds`}
        count={count}
        ring={ring}
        isLow={isLow}
        heat={getHeat(cps)}
        isRunning={isRunning}
        onPress={press}
      />

      <p
        aria-live={isRunning ? "off" : "polite"}
        className={`min-h-12 max-w-80 text-center text-balance ${isFinished && isRecord ? "text-emerald-400" : "text-slate-300"}`}
      >
        {getMessage()}
      </p>

      <PaceChart pace={getPace(times, chartLength)} bestCps={bestCps} />

      {isRunning && (
        <button
          type="button"
          onClick={reset}
          className="absolute right-3 bottom-3 cursor-pointer rounded-lg px-3 py-2 text-sm text-slate-400 hover:text-slate-100"
        >
          Reset
        </button>
      )}
    </section>
  );
}

type StatProps = {
  label: string;
  value: React.ReactNode;
  color: string;
};

function Stat({ label, value, color }: StatProps) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-sm text-slate-400">{label}</dt>
      <dd className={`text-3xl font-bold tabular-nums lg:text-4xl ${color}`}>
        {value}
      </dd>
    </div>
  );
}
