import { useStudio } from "../hooks/use-studio.tsx";
import type { Beat, Track } from "../lib/beat.ts";
import { changeTrack } from "../lib/edits.ts";
import { Fader } from "./fader.tsx";
import { Knob } from "./knob.tsx";
import styles from "./mixer.module.css";
import { formatPan } from "./sound-panel.tsx";

const ECHOES = {
  "1/16": 1,
  "1/8": 2,
  "Dotted 1/8": 3,
  "1/4": 4,
  "Dotted 1/4": 6,
};

function Strip({ track }: { track: Track }) {
  const { edit, selectTrack, track: selected } = useStudio();
  const change = (changes: Partial<Track>, group?: string) =>
    edit((old) => changeTrack(old, track.id, changes), group);

  const knob = (label: string, key: "echo" | "reverb" | "pump" | "pan") => (
    <Knob
      label={label}
      value={track[key]}
      min={key === "pan" ? -1 : 0}
      format={key === "pan" ? formatPan : undefined}
      onChange={(value) => change({ [key]: value }, `${key} ${track.id}`)}
    />
  );

  return (
    <div
      role="group"
      aria-label={track.name}
      className={styles.strip}
      data-selected={track === selected || undefined}
      data-muted={track.isMuted || undefined}
      style={{ "--color": track.color } as React.CSSProperties}
    >
      <button
        type="button"
        className={styles.name}
        onClick={() => selectTrack(track.id)}
      >
        {track.name}
      </button>
      {knob("Echo", "echo")}
      {knob("Reverb", "reverb")}
      {knob("Pump", "pump")}
      {knob("Pan", "pan")}
      <Fader
        label={`${track.name} level`}
        meter={track.id}
        value={track.level}
        onChange={(level) => change({ level }, `level ${track.id}`)}
      />
      <div className={styles.switches}>
        <button
          type="button"
          aria-label={`Mute ${track.name}`}
          aria-pressed={track.isMuted}
          onClick={() => change({ isMuted: !track.isMuted })}
        >
          M
        </button>
        <button
          type="button"
          aria-label={`Solo ${track.name}`}
          aria-pressed={track.isSoloed}
          onClick={() => change({ isSoloed: !track.isSoloed })}
        >
          S
        </button>
      </div>
    </div>
  );
}

export function Mixer() {
  const { beat, edit } = useStudio();
  const change = (changes: Partial<Beat>, group?: string) =>
    edit((old) => ({ ...old, ...changes }), group);

  return (
    <div className={styles.mixer}>
      <div className={styles.strips}>
        {beat.tracks.map((track) => (
          <Strip key={track.id} track={track} />
        ))}
      </div>
      <div role="group" aria-label="Whole mix" className={styles.master}>
        <h3>Whole mix</h3>
        <div className={styles.shared}>
          <Knob
            label="Glue"
            value={beat.glue}
            onChange={(glue) => change({ glue }, "glue")}
          />
          <Knob
            label="Space"
            value={beat.space}
            initial={0.4}
            onChange={(space) => change({ space }, "space")}
          />
          <label title="The time between two echoes">
            Echo
            <select
              value={beat.echoSteps}
              onChange={(event) =>
                change({ echoSteps: Number(event.target.value) })
              }
            >
              {Object.entries(ECHOES).map(([name, steps]) => (
                <option key={name} value={steps}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label title="The track that everything with some Pump makes room for">
            Pump
            <select
              value={beat.pumpFrom}
              onChange={(event) => change({ pumpFrom: event.target.value })}
            >
              {beat.tracks.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Fader
          label="Whole mix level"
          meter="master"
          value={beat.level}
          onChange={(level) => change({ level }, "level")}
        />
      </div>
    </div>
  );
}
