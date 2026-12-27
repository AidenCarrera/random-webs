"use client";

import { MousePointer2 } from "lucide-react";
import localFont from "next/font/local";

import { Arena } from "./components/arena";
import { Milestones } from "./components/milestones";
import { ModePicker } from "./components/mode-picker";
import { RecentRuns } from "./components/recent-runs";
import { useProgress } from "./hooks/use-progress";
import { useRun } from "./hooks/use-run";
import type { Mode } from "./lib/modes";
import { addResult } from "./lib/progress";

const rubik = localFont({
  src: "../../../public/fonts/rubik-variable-latin.woff2",
  weight: "300 900",
});

/** Releases focus after a click, so the space bar goes to the big button. */
function blurAfterClick(event: React.MouseEvent) {
  const isMouseClick = event.detail > 0;
  if (isMouseClick && event.target instanceof Element) {
    event.target.closest("button")?.blur();
  }
}

export default function ClickSpeedTest() {
  const [{ mode, records, recent }, updateProgress] = useProgress();
  const best = records[mode]?.clicks ?? 0;

  const run = useRun(mode, (times, seconds) => addResult(mode, times, seconds));

  const changeMode = (next: Mode) => {
    run.reset();
    updateProgress({ mode: next });
  };

  return (
    <main
      className={`${rubik.className} flex min-h-dvh touch-manipulation flex-col gap-4 bg-[#0b1224] p-4 text-slate-200 select-none lg:h-dvh lg:min-h-180 lg:gap-6 lg:p-6`}
      onClick={blurAfterClick}
    >
      <h1 className="flex shrink-0 items-center justify-center gap-3 text-2xl font-extrabold text-slate-100 lg:text-3xl">
        <span className="grid size-10 place-items-center rounded-xl bg-blue-600">
          <MousePointer2 aria-hidden="true" className="size-6" />
        </span>
        Click Speed Test
      </h1>

      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-4 md:max-lg:grid-cols-2 lg:min-h-0 lg:grid-cols-[17rem_1fr_17rem] lg:grid-rows-[auto_1fr] lg:gap-5">
        <ModePicker
          mode={mode}
          records={records}
          isDisabled={run.isRunning}
          onChange={changeMode}
        />
        <Arena
          mode={mode}
          run={run}
          best={best}
          isRecord={recent[0]?.isRecord}
        />
        <Milestones mode={mode} clicks={Math.max(best, run.times.length)} />
        <RecentRuns runs={recent} />
      </div>
    </main>
  );
}
