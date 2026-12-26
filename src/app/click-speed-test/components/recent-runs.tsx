import { getModeName, getTier } from "../lib/modes";
import type { Result } from "../lib/progress";
import { getHeat } from "../lib/run";
import styles from "../styles.module.css";
import { Panel } from "./panel";

export function RecentRuns({ runs }: { runs: Result[] }) {
  return (
    <Panel title="Recent runs" className="lg:min-h-0">
      {runs.length === 0 && (
        <p className="text-sm text-slate-500">
          Finish a run and it will show up here.
        </p>
      )}
      <ol className="flex flex-col gap-4 overflow-y-auto [scrollbar-width:none]">
        {runs.map((run) => (
          <li key={run.id} className={styles.run}>
            <div className="flex items-baseline gap-2">
              <span
                className="text-lg font-semibold text-slate-400"
                style={{ color: getTier(run.mode, run.clicks)?.color }}
              >
                {run.clicks}
              </span>
              <span className="text-sm text-slate-400">
                {run.cps.toFixed(1)} CPS
              </span>
              <span className="ml-auto text-sm text-slate-500">
                {getModeName(run.mode)}
              </span>
            </div>
            <div aria-hidden="true" className={styles.sparks}>
              {run.pace.map((clicks, second) => (
                <span
                  key={second}
                  style={{ "--heat": getHeat(clicks) } as React.CSSProperties}
                />
              ))}
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
