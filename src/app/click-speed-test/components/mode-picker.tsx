import { getModeName, MODES, type Mode } from "../lib/modes";
import type { Progress } from "../lib/progress";

type ModePickerProps = {
  mode: Mode;
  records: Progress["records"];
  isDisabled: boolean;
  onChange: (mode: Mode) => void;
};

export function ModePicker({
  mode,
  records,
  isDisabled,
  onChange,
}: ModePickerProps) {
  return (
    <div
      role="group"
      aria-label="Mode"
      className="grid grid-cols-4 gap-1 rounded-2xl bg-[#162033] p-1.5 md:max-lg:col-span-2 lg:grid-cols-2"
    >
      {MODES.map((option) => (
        <button
          key={option}
          type="button"
          disabled={isDisabled}
          aria-pressed={option === mode}
          onClick={() => onChange(option)}
          className="flex flex-col items-center rounded-xl py-2 text-slate-400 transition-colors enabled:cursor-pointer enabled:not-aria-pressed:hover:bg-slate-700/40 enabled:not-aria-pressed:hover:text-slate-200 disabled:opacity-50 aria-pressed:bg-blue-600 aria-pressed:text-white lg:py-3"
        >
          <span className="font-semibold lg:text-lg">
            {getModeName(option)}
          </span>
          <span className="text-xs opacity-75">
            {records[option]?.clicks
              ? `${records[option].cps.toFixed(1)} CPS`
              : "No runs"}
          </span>
        </button>
      ))}
    </div>
  );
}
