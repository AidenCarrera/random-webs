import { useState } from "react";

import { useDragValue } from "../hooks/use-drag-value.ts";
import { useStudio } from "../hooks/use-studio.tsx";
import styles from "./bench.module.css";
import { Mixer } from "./mixer.tsx";
import { Notes } from "./notes.tsx";
import { Pads, type Bank } from "./pads.tsx";
import { SoundPanel } from "./sound-panel.tsx";
import { StepPads } from "./step-pads.tsx";

const BANKS: Bank[] = ["Tracks", "Keys", "Effects"];
const PANELS = ["Sound", "Notes", "Mix"] as const;

const HEIGHT = { min: 232, max: 640 };
const HEIGHT_KEY = "beat-maker-bench";

type Panel = (typeof PANELS)[number];
type PhoneTab = "Steps" | Bank | Panel;

type TabsProps<T extends string> = {
  label: string;
  tabs: readonly T[];
  shown: T | null;
  onChange: (tab: T) => void;
};

function Tabs<T extends string>({
  label,
  tabs,
  shown,
  onChange,
}: TabsProps<T>) {
  return (
    <div role="group" aria-label={label} className={styles.tabs}>
      {tabs.map((name) => (
        <button
          key={name}
          type="button"
          aria-pressed={name === shown}
          onClick={() => onChange(name)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

function PanelContent({ panel }: { panel: Panel }) {
  const { track } = useStudio();
  if (panel === "Mix") return <Mixer />;
  if (!track) return null;
  return panel === "Sound" ? (
    <SoundPanel track={track} />
  ) : (
    <Notes track={track} />
  );
}

/** The line between the tracks and the bench. Drag it to make room. */
function useHeight() {
  const initial = Math.round(Math.max(336, window.innerHeight * 0.34));
  const [height, setHeight] = useState(
    () => Number(localStorage.getItem(HEIGHT_KEY)) || initial,
  );
  const drag = useDragValue({
    value: height,
    ...HEIGHT,
    initial,
    step: 1,
    pixels: HEIGHT.max - HEIGHT.min,
    onChange(next) {
      setHeight(next);
      localStorage.setItem(HEIGHT_KEY, String(next));
    },
  });
  const divider = (
    <div
      {...drag}
      role="separator"
      aria-label="Resize"
      aria-orientation="horizontal"
      aria-valuemin={HEIGHT.min}
      aria-valuemax={HEIGHT.max}
      aria-valuenow={height}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className={styles.divider}
    />
  );
  return { height, divider };
}

/** The lower half: pads to play, and the tools for the selected track. */
export function Bench() {
  const { track, getSoundOf } = useStudio();
  const [panel, setPanel] = useState<Panel>("Sound");
  const [bank, setBank] = useState<Bank>("Tracks");
  const { height, divider } = useHeight();

  return (
    <div className={styles.bench} style={{ height }}>
      {divider}
      <section aria-label="Pads" className={styles.pads}>
        <div className={styles.bar}>
          <Tabs label="Pads" tabs={BANKS} shown={bank} onChange={setBank} />
        </div>
        <Pads key={bank} bank={bank} hasKeyboard />
      </section>
      <section
        aria-label={panel}
        className={styles.panel}
        style={{ "--color": track?.color } as React.CSSProperties}
      >
        <div className={styles.bar}>
          <Tabs label="Tools" tabs={PANELS} shown={panel} onChange={setPanel} />
          {track && panel !== "Mix" && (
            <p className={styles.subject}>
              <b>{track.name}</b>{" "}
              {getSoundOf(track).name !== track.name && getSoundOf(track).name}
            </p>
          )}
        </div>
        <PanelContent panel={panel} />
      </section>
    </div>
  );
}

/** Everything in one place, for thumbs. The open tab closes again. */
export function PhoneBench() {
  const { track } = useStudio();
  const [tab, setTab] = useState<PhoneTab | null>("Steps");
  const isBank = (name: string | null): name is Bank =>
    BANKS.includes(name as Bank);

  return (
    <section
      aria-label={tab ?? "Tools"}
      className={styles.panel}
      data-closed={tab === null || undefined}
      style={{ "--color": track?.color } as React.CSSProperties}
    >
      <Tabs
        label="Tools"
        tabs={["Steps", ...BANKS, ...PANELS]}
        shown={tab}
        onChange={(name) => setTab(name === tab ? null : name)}
      />
      {tab === "Steps" && <StepPads />}
      {isBank(tab) && <Pads key={tab} bank={tab} hasKeyboard={false} />}
      {tab !== null && tab !== "Steps" && !isBank(tab) && (
        <PanelContent panel={tab} />
      )}
    </section>
  );
}
