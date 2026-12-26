import { inventSystem, PRESETS } from "../lib/presets";
import type { System } from "../lib/system";

type SystemMenuProps = {
  current: System;
  onLoad: (system: System) => void;
};

export function SystemMenu({ current, onLoad }: SystemMenuProps) {
  const items = [
    ...PRESETS.map(({ about, system }) => ({
      name: system.name,
      about,
      load: () => onLoad(system),
      isCurrent: system === current,
    })),
    {
      name: "Surprise me",
      about: "A new system every time",
      load: () => onLoad(inventSystem()),
      isCurrent: false,
    },
  ];
  return (
    <ul className="mt-4 -ml-3 w-76 animate-in rounded-3xl bg-[#0c0c12] p-2 fade-in">
      {items.map(({ name, about, load, isCurrent }) => (
        <li key={name}>
          <button
            type="button"
            onClick={load}
            aria-current={isCurrent || undefined}
            className="w-full rounded-2xl px-3 py-2 text-left transition-colors hover:bg-white/12 aria-current:bg-white/12"
          >
            <span className="block text-lg leading-tight font-medium">
              {name}
            </span>
            <span className="text-sm text-white/65">{about}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
