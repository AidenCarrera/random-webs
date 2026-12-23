"use client";

import { Minus, Music, Plus, Settings2 } from "lucide-react";
import { useEffect, useEffectEvent, useReducer, useState } from "react";
import * as Tone from "tone";

import { isTypingTarget } from "@/lib/keyboard";

import { EffectSlider } from "./components/effect-slider";
import { KeyPicker } from "./components/key-picker";
import { OptionButtons } from "./components/option-buttons";
import { PadGrid } from "./components/pad-grid";
import { TapTempo } from "./components/tap-tempo";
import { WaveGlyph } from "./components/wave-glyph";
import { useSynth } from "./hooks/use-synth";
import {
  getColumns,
  getHeldPads,
  getKeyLabel,
  getPadKeys,
  GRID_SIZES,
  NO_PADS,
  padsReducer,
  type GridSize,
} from "./lib/pads";
import {
  chordOn,
  getOctaves,
  noteAt,
  SCALES,
  type ScaleName,
} from "./lib/scales";
import {
  DEFAULT_SOUND,
  DIVISION_LABELS,
  nextDivision,
  RANGES,
  WAVEFORMS,
  type Division,
  type Sound,
  type Waveform,
} from "./lib/sound";
import styles from "./styles.module.css";

const SCALE_NAMES = Object.keys(SCALES) as ScaleName[];
const WAVEFORM_NAMES = Object.keys(WAVEFORMS) as Waveform[];
const PLAY_MODES = ["Note", "Chord", "Arp"] as const;

type PlayMode = (typeof PLAY_MODES)[number];

const OCTAVE_KEYS: Record<string, number> = { ArrowUp: 1, ArrowDown: -1 };

/** The pad that a key plays, or -1. */
function getPadForKey({ code, key, target }: KeyboardEvent, padKeys: string[]) {
  const isActivation = key === "Enter" || key === " ";
  if (isActivation && target instanceof HTMLElement && target.dataset.pad) {
    return Number(target.dataset.pad);
  }
  return padKeys.indexOf(getKeyLabel(code));
}

export default function PadSynth() {
  const [isOn, setIsOn] = useState(false);
  const [sound, setSound] = useState(DEFAULT_SOUND);
  const [scale, setScale] = useState<ScaleName>("Major");
  const [playMode, setPlayMode] = useState<PlayMode>("Note");
  const [arpRate, setArpRate] = useState<Division>("8n");
  const [gridSize, setGridSize] = useState<GridSize>("4×4");
  const [key, setKey] = useState(0);
  const [octaveShift, setOctaveShift] = useState(0);
  const [pads, dispatch] = useReducer(padsReducer, NO_PADS);

  const columns = getColumns(gridSize);
  const padKeys = getPadKeys(columns);
  const octaves = getOctaves(scale, padKeys.length);
  const octave = Math.max(
    octaves.min,
    Math.min(octaves.max, octaves.usual + octaveShift),
  );
  const getNote = (step: number) => noteAt(scale, key, octave, step);

  const heldPads = getHeldPads(pads);
  const steps =
    playMode === "Note" ? heldPads : new Set(heldPads.flatMap(chordOn));
  const soundingNotes = useSynth({
    isOn,
    sound,
    notes: [...steps].sort((a, b) => a - b).map(getNote),
    arpRate: playMode === "Arp" ? arpRate : null,
  });

  const changeSound = (change: Partial<Sound>) =>
    setSound({ ...sound, ...change });

  const press = (source: number | string, pad: number) => {
    // Browsers only allow sound to start from a press like this one.
    void Tone.start();
    setIsOn(true);
    dispatch({ type: "press", source, pad });
  };

  const release = (source: number | string) => {
    // On touchscreens, only lifting a finger counts as a press.
    void Tone.start();
    dispatch({ type: "release", source });
  };

  const shiftOctave = (by: number) => {
    const next = octave + by;
    if (next < octaves.min || next > octaves.max) return;
    setOctaveShift(next - octaves.usual);
  };

  const selectGridSize = (next: GridSize) => {
    // Held pads may not exist on the new grid.
    dispatch({ type: "clear" });
    setGridSize(next);
  };

  const selectPlayMode = (next: PlayMode) => {
    if (next === "Arp" && playMode === "Arp") setArpRate(nextDivision(arpRate));
    setPlayMode(next);
  };

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const octaveStep = OCTAVE_KEYS[event.key];
    if (octaveStep && !isTypingTarget(event.target)) {
      event.preventDefault();
      shiftOctave(octaveStep);
      return;
    }

    const pad = getPadForKey(event, padKeys);
    if (pad === -1) return;

    event.preventDefault();
    if (!event.repeat) press(event.code, pad);
  });

  const handleKeyUp = useEffectEvent((event: KeyboardEvent) =>
    dispatch({ type: "release", source: event.code }),
  );

  // Releases that happen in another window never arrive.
  const handleBlur = useEffectEvent(() => {
    for (const source of pads.touched.keys()) {
      dispatch({ type: "release", source });
    }
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, []);

  return (
    <main
      className={`${styles.root} animate-in fade-in`}
      style={
        { "--tint": WAVEFORMS[sound.waveform].color } as React.CSSProperties
      }
    >
      <div className={styles.card}>
        <div className={styles.sidebar}>
          <header className={styles.header}>
            <div className={styles.logo}>
              <Music className="size-6 sm:size-8" />
            </div>
            <div className="mr-auto">
              <h1 className="text-2xl font-bold tracking-tight whitespace-nowrap text-slate-700 sm:text-3xl">
                PAD SYNTH
              </h1>
              <p className={styles.subtitle}>Soft Tactile Interface</p>
            </div>
            <button
              type="button"
              popoverTarget="pad-synth-menu"
              aria-label="More settings"
              title="More settings"
              className={`${styles.round} ${styles.menuButton}`}
            >
              <Settings2 className="size-5" />
            </button>
            <TapTempo
              tempo={sound.tempo}
              onChange={(tempo) => changeSound({ tempo })}
            />
          </header>

          <div id="pad-synth-menu" popover="auto" className={styles.menu}>
            <h2 className={styles.label}>Grid Size</h2>
            <OptionButtons
              label="Grid Size"
              options={GRID_SIZES}
              value={gridSize}
              onSelect={selectGridSize}
            />
            <div role="group" aria-label="Octave" className={styles.octave}>
              <span>Octave</span>
              <button
                type="button"
                onClick={() => shiftOctave(-1)}
                disabled={octave === octaves.min}
                aria-label="Octave down"
                title="Octave down (down arrow)"
                className={styles.button}
              >
                <Minus className="size-4" />
              </button>
              <output className="tabular-nums">
                {octave > octaves.usual && "+"}
                {octave - octaves.usual}
              </output>
              <button
                type="button"
                onClick={() => shiftOctave(1)}
                disabled={octave === octaves.max}
                aria-label="Octave up"
                title="Octave up (up arrow)"
                className={styles.button}
              >
                <Plus className="size-4" />
              </button>
            </div>
            <EffectSlider
              label="Tempo"
              value={sound.tempo}
              range={RANGES.tempo}
              readout={`${sound.tempo} BPM`}
              onChange={(tempo) => changeSound({ tempo })}
            />
          </div>

          <div className={styles.controls}>
            <section className={`${styles.panel} ${styles.playModes}`}>
              <h2 className={styles.label}>Play Mode</h2>
              <OptionButtons
                label="Play Mode"
                options={PLAY_MODES}
                value={playMode}
                onSelect={selectPlayMode}
                renderOption={(mode) =>
                  mode === "Arp" && playMode === "Arp"
                    ? `Arp ${DIVISION_LABELS[arpRate]}`
                    : mode
                }
              />
              <button
                type="button"
                onClick={() => dispatch({ type: "toggle-hold" })}
                aria-pressed={pads.latched !== null}
                title="Keep pads playing until you press them again"
                className={styles.button}
              >
                Hold
              </button>
            </section>

            <section className={styles.panel}>
              <div className="flex items-center justify-center gap-1 sm:gap-2">
                <h2 className={styles.label}>Scale Mode</h2>
                <KeyPicker scale={scale} value={key} onChange={setKey} />
              </div>
              <OptionButtons
                label="Scale Mode"
                options={SCALE_NAMES}
                value={scale}
                onSelect={setScale}
              />
            </section>

            <section className={`${styles.panel} ${styles.waveforms}`}>
              <h2 className={styles.label}>Waveform</h2>
              <OptionButtons
                label="Waveform"
                options={WAVEFORM_NAMES}
                value={sound.waveform}
                onSelect={(waveform) => changeSound({ waveform })}
                renderOption={(waveform) => (
                  <>
                    <WaveGlyph waveform={waveform} />
                    {waveform}
                  </>
                )}
              />
            </section>

            <section className={`${styles.panel} ${styles.sliders}`}>
              <EffectSlider
                label="Volume"
                value={sound.volume}
                range={RANGES.volume}
                onChange={(volume) => changeSound({ volume })}
              />
              <EffectSlider
                label="Reverb"
                value={sound.reverb}
                range={RANGES.reverb}
                onChange={(reverb) => changeSound({ reverb })}
              />
              <EffectSlider
                label="Echo"
                value={sound.echo}
                range={RANGES.echo}
                readout={`${Math.round(sound.echo * 100)}%`}
                onChange={(echo) => changeSound({ echo })}
              >
                <button
                  type="button"
                  onClick={() =>
                    changeSound({ echoTime: nextDivision(sound.echoTime) })
                  }
                  title="Echo time"
                  className={styles.chip}
                >
                  {DIVISION_LABELS[sound.echoTime]}
                </button>
              </EffectSlider>
            </section>
          </div>
        </div>

        <PadGrid
          columns={columns}
          notes={padKeys.map((_, step) => getNote(step))}
          keys={padKeys}
          heldPads={heldPads}
          soundingNotes={soundingNotes}
          onPress={press}
          onRelease={release}
        />
      </div>
    </main>
  );
}
