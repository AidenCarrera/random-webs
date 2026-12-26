import { STAR_NAMES, STARS } from "../lib/stars";
import type { System } from "../lib/system";
import { Panel, PANEL_BUTTON, Switch } from "./panel";
import { StarBall } from "./star-ball";

type StarEditorProps = {
  system: System;
  onChange: (change: Partial<System>) => void;
  onDone: () => void;
};

export function StarEditor({ system, onChange, onDone }: StarEditorProps) {
  return (
    <Panel label="Customize the star">
      <div className="flex items-center gap-2">
        <input
          type="text"
          aria-label="Name of the system"
          value={system.name}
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

      <div
        role="group"
        aria-label="Star"
        className="mt-3 grid grid-cols-2 gap-1"
      >
        {STAR_NAMES.map((name) => {
          const { mass, light } = STARS[name];
          return (
            <button
              key={name}
              type="button"
              aria-pressed={system.star === name}
              onClick={() => onChange({ star: name, mass, light })}
              className="flex h-18 items-center gap-3 rounded-2xl px-3 text-left font-medium transition-colors hover:bg-white/10 aria-pressed:bg-white/16"
            >
              <StarBall star={name} />
              {STARS[name].name}
            </button>
          );
        })}
      </div>

      <div className="mt-3 border-t border-white/12 pt-2">
        <Switch
          label="Asteroid belt"
          isOn={system.hasBelt}
          onChange={(hasBelt) => onChange({ hasBelt })}
        />
      </div>
    </Panel>
  );
}
